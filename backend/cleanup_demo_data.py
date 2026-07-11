import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

async def cleanup():
    client = AsyncIOMotorClient(os.environ["MONGO_URL"])
    db = client[os.environ["DB_NAME"]]
    
    demo_user = await db.users.find_one({"email": "demo@campsmart.ai"})
    if demo_user:
        user_id = demo_user["id"]
        # Delete demo user notifications
        res_n = await db.notifications.delete_many({"user_id": user_id})
        # Delete demo user orders
        res_o = await db.orders.delete_many({"user_id": user_id})
        
        print(f"Cleanup complete for demo@campsmart.ai (user_id: {user_id}).")
        print(f"Deleted {res_n.deleted_count} notifications.")
        print(f"Deleted {res_o.deleted_count} orders.")
    else:
        print("Demo user not found.")
        
    client.close()

if __name__ == "__main__":
    asyncio.run(cleanup())
