"""The key a Vehicle's records are written under on every topic."""


# One-way door: do not change the key (ADR 0001, domain ADR 0001).
def record_key(operator_id: str, vehicle_number: str) -> str:
    return f"{operator_id}/{vehicle_number}"
