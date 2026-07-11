import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv('backend/.env')

async def check():
    client = AsyncIOMotorClient(os.environ['MONGO_URL'])
    db = client[os.environ['DB_NAME']]
    count = await db.notifications.count_documents({})
    print(f'Total notifications in DB: {count}')
    if count > 0:
        notifs = await db.notifications.find().to_list(100)
        for n in notifs:
            user = await db.users.find_one({'id': n['user_id']})
            email = user.get('email') if user else 'UNKNOWN'
            print(f'User: {email}, Title: {n["title"]}')
    client.close()

asyncio.run(check())
