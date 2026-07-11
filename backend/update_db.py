import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv

load_dotenv()
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
client = AsyncIOMotorClient(MONGO_URI)
db = client.campsmart

async def update():
    await db.categories.update_one(
        {"slug": "cooking"},
        {"$set": {"image": "/cooking_kit.png"}}
    )
    print("Updated cooking kit image in DB")

asyncio.run(update())
