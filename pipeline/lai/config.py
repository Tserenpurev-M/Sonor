"""Pipeline constants."""
BBOX = (47.80, 106.60, 48.05, 107.30)  # (S, W, N, E) — Ulaanbaatar
H3_RES = 9
RADIUS_M = 500
ROAD_CAP_M = 3000
LEVEL_M = 3.35  # metres per storey (inverse of the height rule)

# Ordered per-cell feature list (Task 2). rent_* are filled by the listings run (Task 9).
FEATURES = [
    "res_floor_m2", "office_count", "university_count", "school_count", "hospital_count", "mall_count",
    "bus_stop_count", "main_road_dist_m",
    "comp_cafe", "comp_grocery", "comp_pharmacy", "comp_beauty", "comp_restaurant",
    "building_count", "completeness", "rent_median_m2", "listing_count",
]

# POI kind → count feature
POI_FEATURE = {
    "office": "office_count", "university": "university_count", "school": "school_count",
    "hospital": "hospital_count", "mall": "mall_count", "bus_stop": "bus_stop_count",
    "cafe": "comp_cafe", "grocery": "comp_grocery", "pharmacy": "comp_pharmacy",
    "beauty": "comp_beauty", "restaurant": "comp_restaurant",
}
