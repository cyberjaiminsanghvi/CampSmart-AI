import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv(".env")
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

async def main():
    prod_res = await db.products.delete_many({})
    cat_res = await db.categories.delete_many({})
    rev_res = await db.reviews.delete_many({})
    print(f"Deleted {prod_res.deleted_count} products.")
    print(f"Deleted {cat_res.deleted_count} categories.")
    print(f"Deleted {rev_res.deleted_count} reviews.")

asyncio.run(main())
