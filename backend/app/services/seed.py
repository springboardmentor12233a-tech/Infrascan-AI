"""
services/seed.py – Seeds roles and user credentials.
"""
from sqlalchemy.orm import Session
from app.models.role import Role, ROLE_NAMES
from app.models.user import User


def seed_roles(db: Session) -> None:
    """Insert the 5 system roles if they don't exist yet."""
    for name in ROLE_NAMES:
        exists = db.query(Role).filter(Role.name == name).first()
        if not exists:
            db.add(Role(name=name))
    db.commit()


def seed_demo_users(db: Session) -> None:
    """Ensure standard demo role accounts exist with known valid passwords."""
    from app.core.security import hash_password

    roles_map = {r.name: r.id for r in db.query(Role).all()}

    demo_accounts = [
        # Primary @infrascan.ai demo accounts
        {"email": "admin@infrascan.ai", "name": "System Administrator", "password": "Admin123!", "role": "Administrator"},
        {"email": "engineer@infrascan.ai", "name": "Civil Engineer", "password": "Engineer123!", "role": "Civil Engineer"},
        {"email": "inspector@infrascan.ai", "name": "Lead Field Inspector", "password": "Inspector123!", "role": "Infrastructure Inspector"},
        {"email": "maintenance@infrascan.ai", "name": "Maintenance Engineer", "password": "Maintenance123!", "role": "Maintenance Engineer"},
        {"email": "manager@infrascan.ai", "name": "Infrastructure Manager", "password": "Manager123!", "role": "Infrastructure Manager"},
        # Alternative aliases for @infrascan.com accounts
        {"email": "admin@infrascan.com", "name": "System Administrator", "password": "Admin123!", "role": "Administrator"},
        {"email": "civil@infrascan.com", "name": "Civil Engineer", "password": "Engineer123!", "role": "Civil Engineer"},
        {"email": "inspector@infrascan.com", "name": "Lead Field Inspector", "password": "Inspector123!", "role": "Infrastructure Inspector"},
        {"email": "maintenance@infrascan.com", "name": "Maintenance Engineer", "password": "Maintenance123!", "role": "Maintenance Engineer"},
        {"email": "manager@infrascan.com", "name": "Infrastructure Manager", "password": "Manager123!", "role": "Infrastructure Manager"},
    ]

    for acc in demo_accounts:
        role_id = roles_map.get(acc["role"])
        if not role_id:
            continue
        user = db.query(User).filter(User.email == acc["email"]).first()
        if user:
            user.password_hash = hash_password(acc["password"])
            user.role_id = role_id
            user.is_active = True
        else:
            db.add(User(
                email=acc["email"],
                full_name=acc["name"],
                password_hash=hash_password(acc["password"]),
                role_id=role_id,
                is_active=True
            ))
    db.commit()
