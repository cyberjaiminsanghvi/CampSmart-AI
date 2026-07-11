import asyncio
import os
import uuid
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(ROOT_DIR, ".env"))
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

CATEGORIES = [
    {
        "name": "Camping Shelters",
        "slug": "camping-shelters",
        "description": "Tents, Tarps, Canopies, Hammocks",
        "meta_title": "Camping Shelters & Tents | CampSmart",
        "meta_description": "Shop high-quality camping shelters, including durable tents, tarps, canopies, and hammocks for all seasons.",
        "banner_image": "/images/categories/shelters_banner.png",
        "icon": "Tent",
        "pool": "tents"
    },
    {
        "name": "Sleeping & Comfort",
        "slug": "sleeping-comfort",
        "description": "Sleeping Bags, Sleeping Pads, Air Mattresses, Camping Furniture",
        "meta_title": "Sleeping Bags & Camp Comfort | CampSmart",
        "meta_description": "Discover thermal sleeping bags, comfortable sleeping pads, air mattresses, and camping furniture.",
        "banner_image": "/images/categories/sleeping_banner.png",
        "icon": "Moon",
        "pool": "sleeping-bags"
    },
    {
        "name": "Cooking & Hydration",
        "slug": "cooking-hydration",
        "description": "Camp Stoves, Cookware, Utensils, Water Bottles, Coolers",
        "meta_title": "Camp Cooking & Hydration Gear | CampSmart",
        "meta_description": "Everything you need for outdoor meals: camp stoves, cookware, utensils, and hydration solutions.",
        "banner_image": "/images/categories/cooking_banner.png",
        "icon": "Flame",
        "pool": "cooking"
    },
    {
        "name": "Hiking & Outdoor Gear",
        "slug": "hiking-outdoor-gear",
        "description": "Backpacks, Trekking Poles, Navigation, Survival Gear, First Aid, Tools",
        "meta_title": "Hiking Backpacks & Outdoor Gear | CampSmart",
        "meta_description": "Explore top-tier hiking backpacks, trekking poles, survival gear, and essential outdoor tools.",
        "banner_image": "/images/categories/hiking_banner.png",
        "icon": "Compass",
        "pool": "backpacks"
    },
    {
        "name": "Clothing & Accessories",
        "slug": "clothing-accessories",
        "description": "Outdoor Clothing, Footwear, Rain Gear, Headlamps, Power Banks",
        "meta_title": "Outdoor Clothing & Camping Accessories | CampSmart",
        "meta_description": "Performance outdoor clothing, footwear, headlamps, and power banks for any adventure.",
        "banner_image": "/images/categories/clothing_banner.png",
        "icon": "Shirt",
        "pool": "hiking-boots"
    }
]

def map_pool_to_category(pool):
    mapping = {
        "tents": "camping-shelters",
        "hammocks": "camping-shelters",
        "sleeping-bags": "sleeping-comfort",
        "camping-chairs": "sleeping-comfort",
        "camping-tables": "sleeping-comfort",
        "cooking": "cooking-hydration",
        "water-filters": "cooking-hydration",
        "backpacks": "hiking-outdoor-gear",
        "trekking-poles": "hiking-outdoor-gear",
        "survival-kits": "hiking-outdoor-gear",
        "lanterns": "clothing-accessories", # Could be outdoor gear too
        "hiking-boots": "clothing-accessories"
    }
    return mapping.get(pool, "hiking-outdoor-gear")

async def main():
    print("Clearing existing categories...")
    await db.categories.delete_many({})
    
    print("Inserting 5 main categories...")
    from datetime import datetime, timezone
    def now_iso(): return datetime.now(timezone.utc).isoformat()
    
    for c in CATEGORIES:
        await db.categories.update_one(
            {"slug": c["slug"]},
            {"$setOnInsert": {**c, "id": str(uuid.uuid4()), "created_at": now_iso()}},
            upsert=True
        )
    print("Categories inserted successfully!")

    print("Re-assigning products...")
    # Because products may have been inserted with the old exact 'slug' from old categories,
    # and they probably have their 'category_slug' set. 
    # Let's map old category slugs to new category slugs.
    old_to_new_mapping = {
        "tents": "camping-shelters",
        "camping-shelters": "camping-shelters",
        
        "sleeping-bags": "sleeping-comfort",
        "sleeping-comfort": "sleeping-comfort",
        "camping-chairs": "sleeping-comfort",
        "camping-tables": "sleeping-comfort",
        
        "cooking": "cooking-hydration",
        "cooking-hydration": "cooking-hydration",
        "water-filters": "cooking-hydration",
        
        "backpacks": "hiking-outdoor-gear",
        "hiking-outdoor-gear": "hiking-outdoor-gear",
        "trekking-poles": "hiking-outdoor-gear",
        "survival-kits": "hiking-outdoor-gear",
        
        "lanterns": "clothing-accessories",
        "hiking-boots": "clothing-accessories",
        "clothing-accessories": "clothing-accessories"
    }
    
    cursor = db.products.find({})
    count = 0
    async for product in cursor:
        old_cat = product.get("category_slug")
        new_cat = old_to_new_mapping.get(old_cat)
        
        if not new_cat:
            # Fallback heuristic using description/name
            text = (product.get("name", "") + " " + product.get("description", "")).lower()
            if "tent" in text or "tarp" in text or "hammock" in text:
                new_cat = "camping-shelters"
            elif "sleeping bag" in text or "pad" in text or "mattress" in text:
                new_cat = "sleeping-comfort"
            elif "stove" in text or "cookware" in text or "water bottle" in text:
                new_cat = "cooking-hydration"
            elif "jacket" in text or "boot" in text or "clothing" in text:
                new_cat = "clothing-accessories"
            else:
                new_cat = "hiking-outdoor-gear"
                
        if old_cat != new_cat:
            await db.products.update_one({"_id": product["_id"]}, {"$set": {"category_slug": new_cat}})
            count += 1
            
    print(f"Updated {count} products to the 5 main categories.")

if __name__ == "__main__":
    asyncio.run(main())
