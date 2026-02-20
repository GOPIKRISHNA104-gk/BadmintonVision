import { z } from "zod";

// --- Core Primitives ---

export const Vector3Schema = z.object({
    x: z.number(), // meters
    y: z.number(), // meters (height)
    z: z.number(), // meters (depth)
});

export type Vector3 = z.infer<typeof Vector3Schema>;

export const QuaternionSchema = z.object({
    x: z.number(),
    y: z.number(),
    z: z.number(),
    w: z.number(),
});

export type Quaternion = z.infer<typeof QuaternionSchema>;

// --- Entity Tracking ---

export const JointTypeSchema = z.enum([
    "Nose", "Neck", "RShoulder", "RElbow", "RWrirst", "LShoulder", "LElbow", "LWrist",
    "MidHip", "RHip", "RKnee", "RAnkle", "LHip", "LKnee", "LAnkle",
    "RBigToe", "LBigToe", "RHeel", "LHeel"
]);

export type JointType = z.infer<typeof JointTypeSchema>;

export const SkeletonSchema = z.record(JointTypeSchema, Vector3Schema);

export type Skeleton = z.infer<typeof SkeletonSchema>;

export const PlayerStateSchema = z.object({
    playerId: z.string(),
    name: z.string(),
    teamId: z.string(),
    position: Vector3Schema, // Center of mass
    orientation: QuaternionSchema,
    skeleton: SkeletonSchema.optional(), // Detailed pose functionality
    velocity: Vector3Schema,
    stamina: z.number().min(0).max(100),
    heartRate: z.number().optional(),
});

export type PlayerState = z.infer<typeof PlayerStateSchema>;

export const ObjectTypeSchema = z.enum(["Shuttlecock", "TennisBall", "PingPongBall", "SquashBall"]);

export const BallStateSchema = z.object({
    id: z.string(),
    type: ObjectTypeSchema,
    position: Vector3Schema,
    velocity: Vector3Schema,
    acceleration: Vector3Schema,
    spin: Vector3Schema.optional(), // angular velocity
    confidence: z.number().min(0).max(1), // detection confidence
    lastImpactTime: z.number().optional(), // timestamp
});

export type BallState = z.infer<typeof BallStateSchema>;

// --- Court & Environment ---

export const CourtDimensionsSchema = z.object({
    width: z.number(),
    length: z.number(),
    netHeight: z.number(),
    lines: z.array(z.object({
        name: z.string(), // e.g., "Baseline", "ServiceLine"
        start: Vector3Schema,
        end: Vector3Schema,
        type: z.enum(["Boundary", "Service", "Center"])
    }))
});

export type CourtDimensions = z.infer<typeof CourtDimensionsSchema>;

// --- Match Simulation & Rules ---

export const MatchPhaseSchema = z.enum([
    "Warmup", "Serving", "Rally", "DeadBall", "Interval", "Finished"
]);

export const MatchEventSchema = z.object({
    id: z.string(),
    timestamp: z.number(),
    type: z.enum(["Score", "Fault", "Out", "In", "Let", "Smash", "RallyEnd"]),
    description: z.string(),
    confidence: z.number(), // Officiating confidence
    requiresReview: z.boolean(),
    coordinates: Vector3Schema.optional(), // Where the event happened (e.g. bounce spot)
});

export type MatchEvent = z.infer<typeof MatchEventSchema>;

export const GameStateSchema = z.object({
    matchId: z.string(),
    sport: z.enum(["Badminton", "Tennis", "TableTennis", "Squash"]),
    phase: MatchPhaseSchema,
    scores: z.record(z.string(), z.number()), // teamId -> score
    currentServer: z.string().optional(),
    players: z.array(PlayerStateSchema),
    objects: z.array(BallStateSchema),
    events: z.array(MatchEventSchema), // Recent events
    timestamp: z.number(), // Sync timestamp
});

export type GameState = z.infer<typeof GameStateSchema>;

// --- Analytics Outputs ---

export const HeatmapPointSchema = z.object({
    x: z.number(),
    z: z.number(),
    intensity: z.number(),
});

export const RallyAnalyticsSchema = z.object({
    rallyId: z.string(),
    duration: z.number(),
    shotCount: z.number(),
    distanceCovered: z.record(z.string(), z.number()), // playerId -> meters
    maxSpeed: z.record(z.string(), z.number()),
    shotTypes: z.array(z.string()), // Sequence of shots
});
