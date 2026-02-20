import { Server } from "http";
import { WebSocket, WebSocketServer } from "ws";
import { GameState, GameStateSchema, Vector3, MatchEvent } from "@shared/digital-twin-schema";

// Simulation constants
const TICK_RATE = 30; // Hz
const TICK_INTERVAL = 1000 / TICK_RATE;

// Court boundaries (Badminton)
const COURT_WIDTH = 6.1;
const COURT_LENGTH = 13.4;

export class DigitalTwinService {
    private wss: WebSocketServer;
    private gameState: GameState;
    private intervalId: NodeJS.Timeout | null = null;
    private clients: Set<WebSocket> = new Set();

    // Simulation state
    private ballVelocity = { x: 0, y: 0, z: 0 };
    private targetPosition = { x: 0, z: 0 };
    private rallyActive = false;
    private lastHitTime = 0;

    constructor(server: Server) {
        this.wss = new WebSocketServer({ server, path: "/ws/digital-twin" });
        this.gameState = this.getInitialState();

        this.setupWebSocket();
        this.startSimulation();
    }

    private getInitialState(): GameState {
        return {
            matchId: "match-" + Date.now(),
            sport: "Badminton",
            phase: "Rally",
            scores: { "team1": 12, "team2": 10 },
            players: [
                {
                    playerId: "p1", name: "Player 1", teamId: "team1",
                    position: { x: -1.5, y: 0, z: 3 },
                    orientation: { x: 0, y: 0, z: 0, w: 1 },
                    velocity: { x: 0, y: 0, z: 0 },
                    stamina: 92
                },
                {
                    playerId: "p2", name: "Player 2", teamId: "team2",
                    position: { x: 1.5, y: 0, z: -3 },
                    orientation: { x: 0, y: 0, z: 0, w: 1 },
                    velocity: { x: 0, y: 0, z: 0 },
                    stamina: 88
                }
            ],
            objects: [{
                id: "shuttle-1",
                type: "Shuttlecock",
                position: { x: 0, y: 1.5, z: 0 },
                velocity: { x: 0, y: 2, z: 0 },
                acceleration: { x: 0, y: -9.8, z: 0 },
                confidence: 0.99
            }],
            events: [],
            timestamp: Date.now()
        };
    }

    private setupWebSocket() {
        this.wss.on("connection", (ws) => {
            // console.log("Client connected to Digital Twin Stream");
            this.clients.add(ws);

            // Send initial state
            ws.send(JSON.stringify({ type: "SYNC", data: this.gameState }));

            ws.on("close", () => {
                this.clients.delete(ws);
            });
        });
    }

    private startSimulation() {
        this.rallyActive = true;
        // Initial serve
        this.ballVelocity = { x: 0.5, y: 8, z: 8 };
        this.gameState.objects[0].position = { x: -1.5, y: 1, z: 3 }; // P1 hand

        this.intervalId = setInterval(() => {
            try {
                this.simulationStep();
                this.broadcastState();
            } catch (error) {
                console.error("Digital Twin Simulation Error:", error);
            }
        }, TICK_INTERVAL);
    }

    private simulationStep() {
        const dt = TICK_INTERVAL / 1000;
        const time = Date.now() / 1000;

        // 1. Simulate Shuttlecock Physics
        const ball = this.gameState.objects[0];

        // Apply gravity and drag
        this.ballVelocity.y -= 9.8 * dt; // Gravity
        this.ballVelocity.x *= 0.98; // Air resistance
        this.ballVelocity.z *= 0.98;

        // Update position
        ball.position.x += this.ballVelocity.x * dt;
        ball.position.y += this.ballVelocity.y * dt;
        ball.position.z += this.ballVelocity.z * dt;

        // Bounce/Net/Hit Logic (Simplified)
        if (ball.position.y < 0) {
            // Hit ground, reset or bounce slightly
            ball.position.y = 0;
            this.ballVelocity = { x: 0, y: 0, z: 0 };

            if (this.rallyActive) {
                // End of rally, wait then serve
                this.rallyActive = false;
                setTimeout(() => this.resetRally(), 2000);
            }
        }

        // 2. Simulate Players AI (Moving to ball)
        this.gameState.players.forEach(p => {
            // Simple logic: if ball is on my side, move towards it
            const isMySide = (p.position.z > 0 && ball.position.z > 0) || (p.position.z < 0 && ball.position.z < 0);

            if (isMySide && this.rallyActive) {
                const targetX = ball.position.x;
                const targetZ = ball.position.z; // Don't go past net

                // Move towards target
                const speed = 4.0;
                const dx = targetX - p.position.x;
                const dz = targetZ - p.position.z;
                const dist = Math.sqrt(dx * dx + dz * dz);

                if (dist > 0.5) {
                    p.position.x += (dx / dist) * speed * dt;
                    p.position.z += (dz / dist) * speed * dt;
                }

                // Check for "Hit"
                if (dist < 1.0 && ball.position.y < 2.5 && ball.position.y > 0.5) {
                    if (Date.now() - this.lastHitTime > 500) {
                        this.hitBall(p.position.z > 0 ? -1 : 1);
                        this.lastHitTime = Date.now();
                    }
                }
            } else {
                // Return to center
                const centerX = 0;
                const centerZ = p.position.z > 0 ? 3 : -3;

                const dx = centerX - p.position.x;
                const dz = centerZ - p.position.z;
                const moveSpeed = 2.0;

                p.position.x += dx * moveSpeed * dt;
                p.position.z += dz * moveSpeed * dt;
            }

            // Idle breathing
            p.position.y = Math.sin(time * 5 + (p.playerId === "p1" ? 0 : 3)) * 0.02;
        });

        this.gameState.timestamp = Date.now();
    }

    private hitBall(directionZ: number) {
        // Randomize shot
        const power = 8 + Math.random() * 4;
        const lift = 5 + Math.random() * 5;
        const spread = (Math.random() - 0.5) * 4;

        this.ballVelocity.z = directionZ * power;
        this.ballVelocity.y = lift;
        this.ballVelocity.x = spread;

        // Add event
        // this.gameState.events.push({
        //     id: Date.now().toString(),
        //     type: "Stroke",
        //     timestamp: Date.now(),
        //     description: "Clear Shot",
        //     confidence: 0.95,
        //     requiresReview: false
        // });
        // Keep events list small
        if (this.gameState.events.length > 5) this.gameState.events.shift();
    }

    private resetRally() {
        // Reset positions
        this.gameState.players[0].position = { x: -1.5, y: 0, z: 3 };
        this.gameState.players[1].position = { x: 1.5, y: 0, z: -3 };

        // Serve
        const server = Math.random() > 0.5 ? 0 : 1;
        const p = this.gameState.players[server];
        this.gameState.objects[0].position = { x: p.position.x, y: 1.5, z: p.position.z };

        // Hit towards other side
        this.hitBall(p.position.z > 0 ? -1 : 1);
        this.rallyActive = true;
    }

    private broadcastState() {
        if (this.clients.size === 0) return;

        const message = JSON.stringify({
            type: "UPDATE",
            data: this.gameState
        });

        for (const client of this.clients) {
            if (client.readyState === WebSocket.OPEN) {
                client.send(message);
            }
        }
    }

    public dispose() {
        if (this.intervalId) clearInterval(this.intervalId);
        this.wss.close();
    }
}

let digitalTwinService: DigitalTwinService | null = null;

export function setupDigitalTwin(server: Server) {
    digitalTwinService = new DigitalTwinService(server);
    return digitalTwinService;
}
