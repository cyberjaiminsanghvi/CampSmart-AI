import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv(".env")
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

async def main():
    res = await db.categories.delete_many({})
    print(f"Deleted {res.deleted_count} categories.")

asyncio.run(main())
