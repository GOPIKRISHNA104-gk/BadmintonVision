-- View for Match Summary
CREATE OR REPLACE VIEW view_match_summary AS
SELECT 
    m.id AS match_id,
    m.name AS match_name,
    m.start_time,
    m.end_time,
    p1.name AS player1_name,
    p2.name AS player2_name,
    m.score_p1,
    m.score_p2,
    m.status
FROM matches m
JOIN players p1 ON m.player1_id = p1.id
JOIN players p2 ON m.player2_id = p2.id;

-- View for Player Performance Stats (Aggregated)
CREATE OR REPLACE VIEW view_player_stats AS
SELECT 
    p.id AS player_id,
    p.name AS player_name,
    COUNT(CASE WHEN m.player1_id = p.id AND m.score_p1 > m.score_p2 THEN 1 
               WHEN m.player2_id = p.id AND m.score_p2 > m.score_p1 THEN 1 END) as wins,
    COUNT(m.id) as total_matches
FROM players p
LEFT JOIN matches m ON m.player1_id = p.id OR m.player2_id = p.id
GROUP BY p.id, p.name;

-- View for Match Events (Telemetry for BI)
CREATE OR REPLACE VIEW view_match_events_bi AS
SELECT 
    me.id,
    me.match_id,
    me.timestamp,
    me.event_type,
    -- Simple extraction if detail is JSON, for PowerBI often better to have flat columns
    me.detail
FROM match_events me;
