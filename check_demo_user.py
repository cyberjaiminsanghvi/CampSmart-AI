import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv('backend/.env')

async def check():
    client = AsyncIOMotorClient(os.environ['MONGO_URL'])
    db = client[os.environ['DB_NAME']]
    demo_user = await db.users.find_one({'email': 'demo@campsmart.ai'})
    if demo_user:
        print(f"Demo user found: id={demo_user['id']}, email={demo_user['email']}, role={demo_user.get('role')}")
    else:
        print('Demo user NOT found.')
    client.close()

asyncio.run(check())
