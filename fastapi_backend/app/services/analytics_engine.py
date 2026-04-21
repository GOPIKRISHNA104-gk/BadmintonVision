import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

class AnalyticsEngine:
    async def generate_match_report(self, match_id: int):
        # Aggregate stats from DB (Postgres + TimeSeries)
        data = {
            "match_id": match_id,
            "duration": "45m",
            "stats": {
                "player1": {"smash_speed_avg": 250, "unforced_errors": 5},
                "player2": {"smash_speed_avg": 240, "unforced_errors": 8}
            }
        }
        
        pdf_path = f"/tmp/match_report_{match_id}.pdf"
        # On Windows it might fail if /tmp doesn't exist, use an absolute typical temp path
        import tempfile
        temp_dir = tempfile.gettempdir()
        pdf_path = os.path.join(temp_dir, f"match_report_{match_id}.pdf")
        
        doc = SimpleDocTemplate(pdf_path, pagesize=A4)
        elements = []
        styles = getSampleStyleSheet()
        
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=24,
            spaceAfter=14,
            textColor=colors.HexColor('#18D2FF')
        )

        h2_style = ParagraphStyle(
            'H2Style',
            parent=styles['Heading2'],
            fontName='Helvetica-Bold',
            fontSize=16,
            spaceAfter=10,
            textColor=colors.HexColor('#22E58A')
        )

        elements.append(Paragraph(f"Badminton Match Report - ID: {match_id}", title_style))
        elements.append(Spacer(1, 12))

        elements.append(Paragraph("Match Overview", h2_style))
        overview_data = [
            ["Duration", data["duration"]],
        ]
        t1 = Table(overview_data, colWidths=[200, 200])
        t1.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f0f0f0')),
            ('TEXTCOLOR', (0,0), (0,-1), colors.HexColor('#333333')),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('FONTNAME', (0,0), (-1,-1), 'Helvetica'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
            ('GRID', (0,0), (-1,-1), 1, colors.HexColor('#cccccc')),
        ]))
        elements.append(t1)
        elements.append(Spacer(1, 20))

        elements.append(Paragraph("Player Stats", h2_style))
        stats_data = [
            ["Metric", "Player 1", "Player 2"],
            ["Avg Smash Speed (km/h)", str(data["stats"]["player1"]["smash_speed_avg"]), str(data["stats"]["player2"]["smash_speed_avg"])],
            ["Unforced Errors", str(data["stats"]["player1"]["unforced_errors"]), str(data["stats"]["player2"]["unforced_errors"])]
        ]
        t2 = Table(stats_data, colWidths=[150, 125, 125])
        t2.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#22E58A')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.black),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('BOTTOMPADDING', (0,0), (-1,0), 12),
            ('BACKGROUND', (0,1), (-1,-1), colors.white),
            ('GRID', (0,0), (-1,-1), 1, colors.black),
        ]))
        elements.append(t2)
        
        doc.build(elements)
        return pdf_path

analytics_engine = AnalyticsEngine()
