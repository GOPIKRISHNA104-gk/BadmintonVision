# SECTION 4 — HOMOGRAPHY IN/OUT MATH IMPLEMENTATION

## 4.1 Homography Mathematical Foundation

A homography `H` is a 3×3 projective transformation matrix that maps points from one plane to another. For court calibration, it maps **pixel coordinates** to **real-world court coordinates**.

```
    ┌   ┐       ┌             ┐   ┌   ┐
    │ X │       │ h11  h12  h13 │   │ x │
s × │ Y │   =   │ h21  h22  h23 │ × │ y │
    │ 1 │       │ h31  h32  h33 │   │ 1 │
    └   ┘       └             ┘   └   ┘

  court          H matrix         pixel
  coords                          coords

Where:
  (x, y)   = pixel coordinates in camera image
  (X, Y)   = real-world court coordinates (meters)
  s        = scale factor (projective)
  H        = 3×3 homography matrix (8 DOF, h33 normalized to 1)

Actual mapping:
  X = (h11·x + h12·y + h13) / (h31·x + h32·y + h33)
  Y = (h21·x + h22·y + h23) / (h31·x + h32·y + h33)
```

**Minimum requirement:** 4 non-collinear point correspondences to solve for 8 unknowns.

## 4.2 BWF Standard Court Dimensions

```
    ┌────────────────────────── 13.40m ──────────────────────────┐
    │                                                            │
    │   ┌──────────────── 11.88m (singles) ────────────────┐     │
    │   │                                                  │     │
    │   │  ┌─────────────────────────────────────────────┐  │     │
    │   │  │          LONG SERVICE LINE                  │  │     │
6.10m  │  │                                             │  │  5.18m
(dbl)  │  │          ┌───── NET (1.55m) ─────┐          │  │(sgl)
    │   │  │          │         │              │          │  │     │
    │   │  │          └─────────┘              │          │  │     │
    │   │  │          SHORT SERVICE LINE       │          │  │     │
    │   │  └─────────────────────────────────────────────┘  │     │
    │   └──────────────────────────────────────────────────┘     │
    │                                                            │
    └────────────────────────────────────────────────────────────┘

Court coordinate system (meters, origin at top-left corner of doubles court):
  (0, 0)         = top-left corner
  (6.10, 0)      = top-right corner
  (0, 13.40)     = bottom-left corner
  (6.10, 13.40)  = bottom-right corner
  Net center     = (3.05, 6.70)
```

## 4.3 4-Point Court Calibration Code

```python
# app/inference/court.py

import cv2
import numpy as np
import json
import logging
from typing import Optional, Tuple, List, Dict, Any
from dataclasses import dataclass

logger = logging.getLogger(__name__)

# BWF standard court dimensions (meters)
COURT_WIDTH_DOUBLES = 6.10
COURT_LENGTH = 13.40
COURT_WIDTH_SINGLES = 5.18
NET_Y = 6.70
SHORT_SERVICE_LINE = 1.98  # from net
LONG_SERVICE_LINE_DOUBLES = 0.76  # from back line

@dataclass
class CalibrationResult:
    H: np.ndarray                    # 3×3 homography
    H_inv: np.ndarray                # inverse (court → pixel)
    pixel_points: np.ndarray         # (4, 2)
    court_points: np.ndarray         # (4, 2)
    reprojection_error: float        # pixels
    is_valid: bool


class CourtCalibrator:
    """
    Homography-based court calibration.
    Maps pixel coordinates to real-world court coordinates (meters).
    """

    def __init__(self):
        self.calibration: Optional[CalibrationResult] = None
        self.is_calibrated = False

        # Default court reference points (meters)
        # These 4 points correspond to the 4 corners of the doubles court
        self.default_court_points = np.array([
            [0.0, 0.0],                          # top-left
            [COURT_WIDTH_DOUBLES, 0.0],           # top-right
            [COURT_WIDTH_DOUBLES, COURT_LENGTH],  # bottom-right
            [0.0, COURT_LENGTH],                  # bottom-left
        ], dtype=np.float32)

    def calibrate(self, pixel_points: np.ndarray,
                  court_points: np.ndarray = None) -> CalibrationResult:
        """
        Compute homography from 4+ pixel-court point correspondences.

        Args:
            pixel_points: (N, 2) pixel coordinates of court corners
            court_points: (N, 2) real-world coordinates (meters).
                          If None, uses default 4 corners.
        """
        if court_points is None:
            court_points = self.default_court_points

        pixel_pts = np.array(pixel_points, dtype=np.float32)
        court_pts = np.array(court_points, dtype=np.float32)

        assert len(pixel_pts) >= 4, "Need at least 4 point correspondences"
        assert len(pixel_pts) == len(court_pts), "Point count mismatch"

        # Compute homography: pixel → court
        H, mask = cv2.findHomography(pixel_pts, court_pts, cv2.RANSAC, 5.0)

        if H is None:
            logger.error("Homography computation failed")
            return CalibrationResult(
                H=np.eye(3), H_inv=np.eye(3),
                pixel_points=pixel_pts, court_points=court_pts,
                reprojection_error=999.0, is_valid=False,
            )

        H_inv = np.linalg.inv(H)

        # Compute reprojection error
        error = self._reprojection_error(pixel_pts, court_pts, H)

        result = CalibrationResult(
            H=H, H_inv=H_inv,
            pixel_points=pixel_pts, court_points=court_pts,
            reprojection_error=error,
            is_valid=error < 5.0,  # < 5 pixel error threshold
        )

        if result.is_valid:
            self.calibration = result
            self.is_calibrated = True
            logger.info(f"Court calibrated. Reprojection error: {error:.2f}px")
        else:
            logger.warning(f"Calibration rejected. Error: {error:.2f}px")

        return result

    def pixel_to_court(self, pixel_point: Tuple[float, float]) -> Tuple[float, float]:
        """
        Transform pixel coordinate to court coordinate (meters).

        Math:
          [X]       [h11 h12 h13]   [x]
          [Y] = H × [h21 h22 h23] × [y]
          [w]       [h31 h32 h33]   [1]

          court_x = X/w
          court_y = Y/w
        """
        if not self.is_calibrated:
            return pixel_point

        H = self.calibration.H
        px = np.array([pixel_point[0], pixel_point[1], 1.0])
        transformed = H @ px
        w = transformed[2]
        if abs(w) < 1e-8:
            return pixel_point
        return (float(transformed[0] / w), float(transformed[1] / w))

    def court_to_pixel(self, court_point: Tuple[float, float]) -> Tuple[float, float]:
        """Inverse: court coordinate (meters) → pixel coordinate."""
        if not self.is_calibrated:
            return court_point

        H_inv = self.calibration.H_inv
        cp = np.array([court_point[0], court_point[1], 1.0])
        transformed = H_inv @ cp
        w = transformed[2]
        if abs(w) < 1e-8:
            return court_point
        return (float(transformed[0] / w), float(transformed[1] / w))

    def _reprojection_error(self, pixel_pts, court_pts, H) -> float:
        """
        Mean reprojection error in pixels.

        For each point pair (p_i, c_i):
          p_reproj = H_inv × c_i
          error_i  = ||p_i - p_reproj||_2
        """
        H_inv = np.linalg.inv(H)
        errors = []
        for pp, cp in zip(pixel_pts, court_pts):
            cp_h = np.array([cp[0], cp[1], 1.0])
            reproj = H_inv @ cp_h
            reproj = reproj[:2] / reproj[2]
            err = np.linalg.norm(pp - reproj)
            errors.append(err)
        return float(np.mean(errors))

    # ── Net position ──

    @property
    def net_y(self) -> Optional[float]:
        """Net position in pixel coordinates (y value)."""
        if not self.is_calibrated:
            return None
        # Net is at court_y = 6.70m, center of court
        net_left = self.court_to_pixel((0.0, NET_Y))
        net_right = self.court_to_pixel((COURT_WIDTH_DOUBLES, NET_Y))
        return (net_left[1] + net_right[1]) / 2

    # ── IN/OUT boundary decision ──

    def is_in_bounds(self, court_point: Tuple[float, float],
                     game_type: str = "singles") -> Dict[str, Any]:
        """
        Determine if a point is IN or OUT.

        Singles court:
          x ∈ [0.46, 5.64]  (inner sideline offset = 0.46m each side)
          y ∈ [0.0, 13.40]

        Doubles court:
          x ∈ [0.0, 6.10]
          y ∈ [0.0, 13.40]

        Returns decision with confidence and margin from nearest line.
        """
        x, y = court_point

        if game_type == "singles":
            sideline_offset = (COURT_WIDTH_DOUBLES - COURT_WIDTH_SINGLES) / 2  # 0.46m
            x_min, x_max = sideline_offset, COURT_WIDTH_DOUBLES - sideline_offset
        else:
            x_min, x_max = 0.0, COURT_WIDTH_DOUBLES

        y_min, y_max = 0.0, COURT_LENGTH

        # Margin from nearest boundary (negative = outside)
        margins = [
            x - x_min,      # left
            x_max - x,      # right
            y - y_min,      # top
            y_max - y,      # bottom
        ]
        min_margin = min(margins)

        # Tolerance: 2cm (shuttlecock landing spread)
        TOLERANCE_M = 0.02

        if min_margin >= -TOLERANCE_M:
            decision = "IN"
        else:
            decision = "OUT"

        # Confidence inversely related to margin ambiguity
        if abs(min_margin) > 0.10:
            confidence = 0.98
        elif abs(min_margin) > 0.05:
            confidence = 0.90
        elif abs(min_margin) > 0.02:
            confidence = 0.75
        else:
            confidence = 0.55  # too close to call

        return {
            "decision": decision,
            "confidence": round(confidence, 3),
            "margin_m": round(min_margin, 4),
            "court_position": {"x": round(x, 3), "y": round(y, 3)},
            "nearest_line": self._nearest_line_name(margins),
        }

    def _nearest_line_name(self, margins: list) -> str:
        names = ["left_sideline", "right_sideline", "baseline_near", "baseline_far"]
        return names[int(np.argmin(margins))]

    # ── Speed Calculation ──

    def compute_speed(self, p1_court: Tuple[float, float],
                      p2_court: Tuple[float, float],
                      dt_seconds: float) -> float:
        """
        Speed in km/h using calibrated court coordinates.

        speed = distance(p1, p2) / dt × 3.6

        Much more accurate than pixel-based speed because
        court coordinates are in meters.
        """
        if dt_seconds <= 0:
            return 0.0
        dx = p2_court[0] - p1_court[0]
        dy = p2_court[1] - p1_court[1]
        dist_m = (dx**2 + dy**2) ** 0.5
        speed_ms = dist_m / dt_seconds
        speed_kmh = speed_ms * 3.6
        return min(round(speed_kmh, 1), 500.0)

    # ── Camera Tilt Compensation ──

    def compensate_tilt(self, additional_points: np.ndarray) -> None:
        """
        Re-calibrate with >4 points to handle perspective distortion
        from tilted cameras. Uses RANSAC to reject outliers.

        For elevated cameras:
          - Use 6-8 visible court intersections
          - RANSAC filter removes misidentified lines
        """
        if len(additional_points) < 6:
            return
        court_intersections = self._compute_court_intersections()
        self.calibrate(additional_points, court_intersections)

    def _compute_court_intersections(self) -> np.ndarray:
        """All visible court line intersections for over-determined calibration."""
        return np.array([
            [0.0, 0.0],                          # TL
            [COURT_WIDTH_DOUBLES, 0.0],           # TR
            [0.0, COURT_LENGTH],                  # BL
            [COURT_WIDTH_DOUBLES, COURT_LENGTH],  # BR
            [0.0, NET_Y],                         # net-left
            [COURT_WIDTH_DOUBLES, NET_Y],         # net-right
            [0.0, NET_Y - SHORT_SERVICE_LINE],    # short service near
            [0.0, NET_Y + SHORT_SERVICE_LINE],    # short service far
        ], dtype=np.float32)

    # ── Serialization ──

    def save(self, path: str):
        if not self.is_calibrated:
            return
        data = {
            "H": self.calibration.H.tolist(),
            "pixel_points": self.calibration.pixel_points.tolist(),
            "court_points": self.calibration.court_points.tolist(),
            "reprojection_error": self.calibration.reprojection_error,
        }
        with open(path, "w") as f:
            json.dump(data, f, indent=2)

    def load(self, path: str) -> bool:
        try:
            with open(path) as f:
                data = json.load(f)
            self.calibrate(
                np.array(data["pixel_points"], dtype=np.float32),
                np.array(data["court_points"], dtype=np.float32),
            )
            return self.is_calibrated
        except Exception as e:
            logger.error(f"Failed to load calibration: {e}")
            return False
```

## 4.4 Accuracy Validation Strategy

| Method | Description |
|--------|-------------|
| **Reprojection error** | Must be < 3.0 pixels for all calibration points |
| **Cross-validation** | Calibrate with 4 points, validate on 4 other known intersections |
| **Known distance test** | Transform two points at known distance (e.g., 6.10m sideline), verify |
| **Net position test** | Net should project to y = 6.70m consistently across x |
| **Grid overlay** | Warp a real court grid back to image space, visually verify alignment |
