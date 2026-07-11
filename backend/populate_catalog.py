import asyncio
import os
import sys
import json
import uuid
import random
from typing import List
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

# Load env
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(ROOT_DIR, ".env"))

# Import Gemini SDK
try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None

# High-resolution Unsplash images directly related to product category names
IMAGE_POOLS = {
    "tents": [
        "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1525811902-f234262c3fde?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1537905569824-f89f14cceb68?w=800&auto=format&fit=crop&q=80"
    ],
    "sleeping-bags": [
        "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1601233749202-95d04d5b3c00?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1621252179027-94459d278660?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1508873696983-2df519f0397e?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1515224526-a2a11816b8a4?w=800&auto=format&fit=crop&q=80"
    ],
    "backpacks": [
        "https://images.unsplash.com/photo-1501555088652-021faa106b9b?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1622260614153-03223fb72052?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1473445730015-841f29a9490b?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1576073719676-aa95576db207?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1551632811-561732d1e306?w=800&auto=format&fit=crop&q=80"
    ],
    "cooking": [
        "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1526253038957-bce54e05968e?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1537225228614-5175516b43d8?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1594498653385-d52725f3f823?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=800&auto=format&fit=crop&q=80"
    ],
    "lanterns": [
        "https://images.unsplash.com/photo-1520013817304-a732410853b5?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1629904854190-25e98bb4f2c0?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1515462277126-270d878326e5?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1547989453-11e67ffb3885?w=800&auto=format&fit=crop&q=80"
    ],
    "camping-chairs": [
        "https://images.unsplash.com/photo-1596436889106-be35e843f974?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1581850518616-bcb8077ab233?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1627978716335-ee7d8d21b72e?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1617135671714-3860086c2d1b?w=800&auto=format&fit=crop&q=80"
    ],
    "camping-tables": [
        "https://images.unsplash.com/photo-1628258334864-3f3343468531?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1601931818296-be60086eb0a6?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1596436889106-be35e843f974?w=800&auto=format&fit=crop&q=80"
    ],
    "hiking-boots": [
        "https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1582966772680-860e372bb558?w=800&auto=format&fit=crop&q=80"
    ],
    "trekking-poles": [
        "https://images.unsplash.com/photo-1605548230624-8d2d0419c517?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1563841930606-67e2bce48b78?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1533240332313-0db49b439ad3?w=800&auto=format&fit=crop&q=80"
    ],
    "water-filters": [
        "https://images.unsplash.com/photo-1616401784845-180882ba9ba8?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1559825481-12a05cc00344?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1508873696983-2df519f0397e?w=800&auto=format&fit=crop&q=80"
    ],
    "survival-kits": [
        "https://images.unsplash.com/photo-1606244864456-8bee63fdb47e?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1599819811279-d5ad9cccf838?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1603398938378-e54eab446dde?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1551632811-561732d1e306?w=800&auto=format&fit=crop&q=80"
    ],
    "hammocks": [
        "https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1542840843-3349799cd86e?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=800&auto=format&fit=crop&q=80"
    ],
    "generic": [
        "https://images.unsplash.com/photo-1533873984035-25970ab07461?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1574169208507-84376144848b?w=800&auto=format&fit=crop&q=80"
    ]
}

CATEGORIES = [
    {
        "name": "Camping Shelters",
        "slug": "camping-shelters",
        "pool": "tents",
        "desc": "Tents, Tarps, Canopies, Hammocks",
        "meta_title": "Camping Shelters & Tents | CampSmart",
        "meta_description": "Shop high-quality camping shelters, including durable tents, tarps, canopies, and hammocks for all seasons.",
        "banner_image": "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=1600&auto=format&fit=crop&q=80",
        "icon": "Tent"
    },
    {
        "name": "Sleeping & Comfort",
        "slug": "sleeping-comfort",
        "pool": "sleeping-bags",
        "desc": "Sleeping Bags, Sleeping Pads, Air Mattresses, Camping Furniture",
        "meta_title": "Sleeping Bags & Camp Comfort | CampSmart",
        "meta_description": "Discover thermal sleeping bags, comfortable sleeping pads, air mattresses, and camping furniture.",
        "banner_image": "https://images.unsplash.com/photo-1508873696983-2df519f0397e?w=1600&auto=format&fit=crop&q=80",
        "icon": "Moon"
    },
    {
        "name": "Cooking & Hydration",
        "slug": "cooking-hydration",
        "pool": "cooking",
        "desc": "Camp Stoves, Cookware, Utensils, Water Bottles, Coolers",
        "meta_title": "Camp Cooking & Hydration Gear | CampSmart",
        "meta_description": "Everything you need for outdoor meals: camp stoves, cookware, utensils, and hydration solutions.",
        "banner_image": "https://images.unsplash.com/photo-1526253038957-bce54e05968e?w=1600&auto=format&fit=crop&q=80",
        "icon": "Flame"
    },
    {
        "name": "Hiking & Outdoor Gear",
        "slug": "hiking-outdoor-gear",
        "pool": "backpacks",
        "desc": "Backpacks, Trekking Poles, Navigation, Survival Gear, First Aid, Tools",
        "meta_title": "Hiking Backpacks & Outdoor Gear | CampSmart",
        "meta_description": "Explore top-tier hiking backpacks, trekking poles, survival gear, and essential outdoor tools.",
        "banner_image": "https://images.unsplash.com/photo-1622260614153-03223fb72052?w=1600&auto=format&fit=crop&q=80",
        "icon": "Compass"
    },
    {
        "name": "Clothing & Accessories",
        "slug": "clothing-accessories",
        "pool": "hiking-boots",
        "desc": "Outdoor Clothing, Footwear, Rain Gear, Headlamps, Power Banks",
        "meta_title": "Outdoor Clothing & Camping Accessories | CampSmart",
        "meta_description": "Performance outdoor clothing, footwear, headlamps, and power banks for any adventure.",
        "banner_image": "https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=1600&auto=format&fit=crop&q=80",
        "icon": "Shirt"
    }
]

def now_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat()

async def generate_products_for_category(client, category: dict, count=13) -> List[dict]:
    category_name = category["name"]
    category_slug = category["slug"]
    category_desc = category.get("desc", "")
    urls = IMAGE_POOLS.get(category["pool"], IMAGE_POOLS["generic"])

    
    prompt = f"""
    You are a professional outdoor eCommerce database populator. Generate an array of exactly {count} distinct, high-quality, realistic camping and outdoor products for the category '{category_name}' (includes: {category_desc}).
    
    IMPORTANT: Respond ONLY with a valid JSON array of objects. Do not include markdown code block formatting (like ```json). Respond with the raw JSON string.
    
    Each object in the array must have the following structure:
    - name: str (highly descriptive and premium-sounding product name, e.g., "Apex Carbon Trekking Poles")
    - sku: str (unique SKU, e.g., "CS-TP-101")
    - brand: str (realistic outdoor brand, e.g., "TrailMaster", "BaseCamp", "NordicRidge")
    - description: str (appealing short description, 2-3 sentences)
    - detailed_description: str (detailed product copy, 1-2 paragraphs)
    - key_features: List[str] (5 to 8 bullet points of features)
    - specifications: Dict[str, str] (e.g. Weight, Material, Folded Length, Load Capacity)
    - price: float (realistic price in Indian Rupees, between 800 and 15000 depending on item)
    - compare_at_price: float (original price, 15% to 35% higher than price, or null if no discount)
    - stock: int (random between 10 and 120)
    - colors: List[str] (e.g., ["Forest Green", "Charcoal Blue"])
    - sizes: List[str] (e.g. ["Regular", "Large"] or ["S", "M", "L"] or [] if not applicable)
    - weight: str (e.g. "250g")
    - material: str (e.g. "Carbon Fiber")
    - featured: bool (true/false)
    - trending: bool (true/false)
    - seo_title: str (SEO-optimized title)
    - seo_meta: str (SEO meta description)
    - tags: List[str] (4-5 relevant tags)
    - reviews: List[dict] (3 to 5 reviews, each with user_name, rating (1-5), comment, and sentiment ("positive" or "negative" or "neutral"))
    
    You must select 2 to 3 image URLs for each product from the following curated pool of category-specific high-resolution Unsplash images. Please assign the most contextually relevant image URLs to the 'images' property:
    {json.dumps(urls)}
    """
    
    api_key = os.environ.get("GEMINI_API_KEY")
    products = []
    
    if api_key and client:
        try:
            response = client.models.generate_content(
                model='gemini-2.5-flash',
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.7
                )
            )
            raw_text = response.text.strip()
            if raw_text.startswith("```"):
                lines = raw_text.splitlines()
                if lines[0].startswith("```"):
                    lines = lines[1:]
                if lines[-1].startswith("```"):
                    lines = lines[:-1]
                raw_text = "\n".join(lines).strip()
            
            products = json.loads(raw_text)
            if not isinstance(products, list):
                products = []
        except Exception as e:
            print(f"Gemini API call failed for {category_name}: {e}. Falling back to templates...")
            products = []
            
    if not products:
        products = []
        brands = ["TrailMaster", "BaseCamp", "NordicRidge", "Alpinist", "QuickCamp", "BaseGear", "Endure"]
        colors_pool = [["Forest Green", "Desert Sand"], ["Navy Blue", "Charcoal"], ["Orange", "Slate Grey"], ["Olive Green"], ["Black"]]
        sizes_pool = [["Regular", "Long"], ["S", "M", "L", "XL"], ["One Size"]]
        
        # Fallback curated template generator with specific names and details per category
        category_templates = {
            "tents": [
                "Trailblazer 1-Person Backpacking Tent", "Summit Peak 2-Person Dome Tent", 
                "Outback Wilderness 4-Person Tent", "Family Haven 6-Person Cabin Tent", 
                "Vanguard Instant Pop-Up Tent", "Skyline Ultralight Bivy Shelter", 
                "Stealth Solo Tunnel Tent", "Explorer 3-Person Geodesic Tent", 
                "Summit Guard 4-Season Expedition Tent", "High Ridge 8-Person Family Tent", 
                "Eclipse Darkroom Camping Tent", "Alpine Ascent Mountain Shelter", "Nomad Canvas Bell Tent"
            ],
            "sleeping-bags": [
                "ThermalPro mummy sleeping bag", "Featherlite summer sleeping bag",
                "Alpine Frost -10C sleeping bag", "Trekker 3-Season sleeping bag",
                "CampComfort rectangular sleeping bag", "Starlight double sleeping bag",
                "Polaris down sleeping bag", "EcoLite recycled sleeping bag",
                "FrostGuard expedition sleeping bag", "Nomad packable sleeping bag",
                "Pioneer junior kids sleeping bag", "Urban travel sleep liner", "DuoComfort twin sleeping bag"
            ],
            "backpacks": [
                "Expedition 75L internal frame pack", "Trailblazer 50L multi-day pack",
                "DayHiker 25L trail backpack", "Summit Climb 40L mountaineering pack",
                "HydroFlow 15L hydration backpack", "Voyager 60L duffel backpack",
                "Stealth ultralight 35L pack", "Outback rugged 55L rucksack",
                "Roamer 45L budget trek pack", "Junior Explorer kids backpack",
                "AquaShield waterproof dry pack", "ActiveFit womens trekking pack", "Urban commuter tech backpack"
            ],
            "cooking": [
                "BaseGear compact camping stove", "Vanguard nesting cookset (10pcs)",
                "Summit Pro dual burner stove", "Ultralight titanium backpacking cup",
                "CampCook non-stick griddle", "Trail chef camp kitchen table",
                "Outback cast iron skillet", "Stealth canister pocket burner",
                "Nesting camp kettle 1.2L", "Stainless steel camp cutlery set",
                "HydroFlask camp coffee mug", "Alpine spice kit container", "EcoWash camp washing tub"
            ],
            "lanterns": [
                "Voyager rechargeable LED lantern", "Apollo 500-lumen headlamp",
                "Stealth solar camp light", "Beacon vintage camp lantern",
                "FireFly micro string lights", "Lumen tactical flashlight",
                "Aurora multi-color tent light", "Orbital telescoping lantern pole",
                "Starlight mosquito repeller lantern", "Nova motion sensor headlamp",
                "SolarPower hand-crank lantern", "Glider clip-on reading light", "Titan 1000L spotlight"
            ],
            "camping-chairs": [
                "Explorer quad-fold arm chair", "Alpha lightweight camp stool",
                "Director comfort chair with table", "Highlander padded folding chair",
                "Low-profile beach and lawn chair", "Double comfort camp loveseat",
                "Recliner luxury camp chair", "Swivel trail stool 360",
                "Hammock-style rocking chair", "Cradle packable chair",
                "Heated camp chair cushion", "Junior camper folding chair", "Drifter compact stool"
            ],
            "camping-tables": [
                "Roll-top aluminum camp table", "Bamboo folding camp table",
                "Utility compact dining table", "Compact backpacking side table",
                "Adventure folding picnic table", "Adjustable height gear table",
                "Mesh storage camp table", "Double decker outdoor table",
                "Bistro camp table round", "Endure heavy-duty cook table",
                "Sidekick clip-on chair table", "Outback tailgate table", "LiteWeight carbon table"
            ],
            "hiking-boots": [
                "Apex waterproof trail boots", "Terrain leather hiking boots",
                "Vanguard mid-cut trail shoes", "Stealth tactical outdoor boots",
                "Summit leather climbing boots", "Trail runner hybrid shoes",
                "Outback mud and rain boots", "DayHiker light trail boots",
                "Wilderness waterproof boots", "Alpine Ascent extreme boots",
                "Women's Fit adventure boots", "Nomad sand and desert boots", "TrekPro protective boots"
            ],
            "trekking-poles": [
                "Carbon fiber telescopic poles", "Anti-shock aluminum trail poles",
                "Explorer folding trekking poles", "Apex twist-lock poles",
                "Stealth cork grip poles", "Summit speed-lock poles",
                "Trailblazer womens specific poles", "Alpine snow-basket poles",
                "Vanguard budget hiking poles", "Nomad camera-mount monopod pole",
                "Featherlite carbon trekking poles", "Nordic walking poles set", "KidCamper mini poles"
            ],
            "water-filters": [
                "TrailPure squeeze water filter", "GravityFlow 3L filter system",
                "Survival straw water filter", "BaseCamp pump water purifier",
                "Insulated stainless water bottle", "Wide-mouth trail bottle 1L",
                "Hydration reservoir bladder 2L", "Collapsible water container 10L",
                "UV purifier rechargeable pen", "Chlorine-free water tablets",
                "AquaSqueeze filtering bottle", "HydroPack runner vest flask", "FastFlow adapter replacement"
            ],
            "survival-kits": [
                "Wilderness emergency first aid kit", "Tactical 100-in-1 survival pack",
                "Ferrocerium fire starter rod", "Utility paracord rope 550 (50ft)",
                "Emergency bivvy thermal blanket", "Signaling mirror and whistle set",
                "High-precision navigation compass", "Pocket wire saw cutter",
                "Waterproof matches container", "Multitool folding pliers",
                "Tactical pen glass breaker", "Solar emergency radio powerbank", "Survival water purification kit"
            ],
            "hammocks": [
                "Single parachute nylon hammock", "Double camper wide hammock",
                "Mosquito net integrated hammock", "Rainfly cover tarp hammock",
                "Heavy-duty tree strap kit (2pcs)", "Portable folding hammock cot",
                "Ultralight pocket micro hammock", "Underquilt thermal hammock shield",
                "Stealth gear sling hammock storage", "Adventure hammock stand frame",
                "DuoComfort canvas swing hammock", "TreeHugger soft straps set", "SoloRest breathable hammock"
            ]
        }
        
        curated_names = category_templates.get(category_slug, [f"{random.choice(brands)} Premium {category_name} Item"])
        for idx in range(count):
            p_name = curated_names[idx % len(curated_names)]
            price = float(random.randint(1200, 9500))
            compare_price = float(round(price * random.choice([1.15, 1.20, 1.25, 1.30])))
            products.append({
                "name": p_name,
                "sku": f"CS-{category_slug[:3].upper()}-{100 + idx}",
                "brand": random.choice(brands),
                "description": f"Engineered for durability, the {p_name} is the perfect companion for your next wilderness expedition.",
                "detailed_description": f"Designed and tested in extreme outdoor conditions, this premium gear offers unparalleled durability, weather resistance, and comfort. Whether you are climbing rugged summits or pitching camp by a serene lake, it delivers outstanding utility and reliable trailside performance.",
                "key_features": [
                    "Ultra-durable, premium grade materials",
                    "Compact and highly packable for transit",
                    "Designed to withstand high wind and precipitation",
                    "Quick and intuitive set up under 5 minutes",
                    "Reflective details for visibility in low light"
                ],
                "specifications": {
                    "Material": random.choice(["Ripstop Polyester", "Hard Anodized Aluminum", "High-Density TPU", "Carbon Steel"]),
                    "Warranty": "2 Year Manufacturer Warranty",
                    "Origin": "Imported"
                },
                "price": price,
                "compare_at_price": compare_price,
                "stock": random.randint(15, 90),
                "colors": random.choice(colors_pool),
                "sizes": random.choice(sizes_pool),
                "weight": f"{random.randint(1, 4)} kg",
                "material": "Ripstop Nylon",
                "featured": random.choice([True, False]),
                "trending": random.choice([True, False]),
                "seo_title": f"Buy {p_name} Online - CampSmart Camping Gear",
                "seo_meta": f"Get the ultimate {p_name}. Reliable trail-tested outdoor gear with warranty.",
                "tags": [category_slug, "outdoor", "gear", "campsmart"],
                "reviews": [
                    {"user_name": "John D.", "rating": 5, "comment": "Outstanding quality, performed perfectly on my last trail trip!", "sentiment": "positive"},
                    {"user_name": "Sarah M.", "rating": 4, "comment": "Very lightweight and reliable, highly recommended.", "sentiment": "positive"}
                ]
            })
            
    for p in products:
        p["id"] = str(uuid.uuid4())
        p["slug"] = p["name"].lower().replace(" ", "-").replace("&", "and").replace("/", "-")
        p["slug"] = "".join(c for c in p["slug"] if c.isalnum() or c == "-")
        p["category_slug"] = category_slug
        p["created_at"] = now_iso()
        
        # If images aren't already set or are empty, populate them from the pool
        if "images" not in p or not p["images"]:
            p_imgs = random.sample(urls, min(len(urls), random.randint(3, 4)))
            p["images"] = p_imgs
        
    return products

async def run_population():
    print("Starting database population...")
    mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
    db_name = os.environ.get("DB_NAME", "campsmart")
    client_db = AsyncIOMotorClient(mongo_url)
    db = client_db[db_name]
    
    # Clean old products and reviews first
    print("Deleting old products and reviews...")
    await db.products.delete_many({})
    await db.reviews.delete_many({})
    
    api_key = os.environ.get("GEMINI_API_KEY")
    client = None
    if api_key:
        try:
            client = genai.Client(api_key=api_key)
            print("Gemini API client initialized successfully.")
        except Exception as e:
            print(f"Failed to initialize Gemini API client: {e}")
    else:
        print("GEMINI_API_KEY not found in env, using local templates.")
        
    print(f"Seeding {len(CATEGORIES)} categories...")
    for cat in CATEGORIES:
        cat_doc = {
            "id": str(uuid.uuid4()),
            "name": cat["name"],
            "slug": cat["slug"],
            "description": cat["desc"],
            "image": IMAGE_POOLS.get(cat["pool"], IMAGE_POOLS["generic"])[0],
            "created_at": now_iso()
        }
        await db.categories.update_one(
            {"slug": cat["slug"]},
            {"$set": cat_doc},
            upsert=True
        )
        
    print("Seeding products category-by-category concurrently...")
    total_inserted = 0
    total_reviews = 0

    async def process_category(cat):
        nonlocal total_inserted, total_reviews
        print(f"Generating products for category: {cat['name']}...")
        prods = await generate_products_for_category(client, cat, count=13)
        print(f"Generated {len(prods)} products for {cat['name']}. Inserting into DB...")
        inserted = 0
        reviews_added = 0
        for p in prods:
            reviews_list = p.pop("reviews", [])
            res = await db.products.update_one(
                {"slug": p["slug"]},
                {"$setOnInsert": p},
                upsert=True
            )
            if res.upserted_id or res.modified_count == 0: # Count as inserted if newly upserted or verified
                inserted += 1
                prod_db = await db.products.find_one({"slug": p["slug"]})
                if prod_db:
                    pid = prod_db["id"]
                    for r in reviews_list:
                        r_doc = {
                            "id": str(uuid.uuid4()),
                            "product_id": pid,
                            "user_name": r.get("user_name", "Camper"),
                            "rating": r.get("rating", 5),
                            "comment": r.get("comment", "Great gear!"),
                            "sentiment": r.get("sentiment", "positive"),
                            "created_at": now_iso()
                        }
                        await db.reviews.insert_one(r_doc)
                        reviews_added += 1
        total_inserted += inserted
        total_reviews += reviews_added
        print(f"Finished {cat['name']}: inserted {inserted} products, {reviews_added} reviews.")

    # Process in chunks of 3 categories to protect Gemini API key rate limits if API runs
    chunk_size = 3
    for i in range(0, len(CATEGORIES), chunk_size):
        chunk = CATEGORIES[i:i+chunk_size]
        await asyncio.gather(*(process_category(cat) for cat in chunk))
        await asyncio.sleep(2.0)

    print(f"Completed! Upserted {total_inserted} new products and inserted {total_reviews} reviews.")
    client_db.close()

if __name__ == "__main__":
    asyncio.run(run_population())
