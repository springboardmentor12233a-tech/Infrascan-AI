from getpass import getpass

from pwdlib import PasswordHash

from database import SessionLocal, User


password_hash = PasswordHash.recommended()


def create_admin():
    db = SessionLocal()

    try:
        email = input("Enter Admin email: ").strip().lower()

        if not email:
            print("Email is required.")
            return

        user = db.query(User).filter(
            User.email == email
        ).first()

        if user:
            print(f"Existing account found: {user.email}")

            confirm = input(
                "Promote this account to Admin? (yes/no): "
            ).strip().lower()

            if confirm != "yes":
                print("Operation cancelled.")
                return

            user.role = "admin"

        else:
            name = input("Enter Admin name: ").strip()

            if not name:
                print("Name is required.")
                return

            password = getpass("Enter Admin password: ")
            confirm_password = getpass("Confirm Admin password: ")

            if len(password) < 8:
                print("Password must contain at least 8 characters.")
                return

            if password != confirm_password:
                print("Passwords do not match.")
                return

            user = User(
                name=name,
                email=email,
                hashed_password=password_hash.hash(password),
                role="admin",
            )

            db.add(user)

        db.commit()

        print("\nAdmin account created/updated successfully!")
        print("Email:", user.email)
        print("Role:", user.role)

    except Exception as error:
        db.rollback()
        print("Error:", error)

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
