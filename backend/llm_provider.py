import os
import logging
from abc import ABC, abstractmethod

logger = logging.getLogger("campsmart.llm")

class LLMProvider(ABC):
    @abstractmethod
    async def chat(self, history: list, new_message: str, system_prompt: str) -> str:
        pass

    @abstractmethod
    async def image_search(self, image_base64: str, system_prompt: str) -> str:
        pass


class GeminiProvider(LLMProvider):
    def __init__(self, api_key: str = None):
        try:
            from google import genai
            self.genai = genai
        except ImportError:
            raise ImportError("Please install google-genai package.")
        
        api_key = api_key or os.environ.get("GEMINI_API_KEY")
        logger.info(f"GeminiProvider initialized with API key: {api_key[:5]}...{api_key[-5:] if api_key else ''}")
        if not api_key or api_key.strip() == "" or api_key == "dummy_key_for_testing":
            raise ValueError("GEMINI_API_KEY is missing or invalid. Please configure it in backend/.env")
        
        try:
            self.client = self.genai.Client(api_key=api_key)
        except Exception as e:
            raise ValueError(f"Failed to initialize Gemini client: {str(e)}")
            
        self.model_name = "gemini-2.5-flash"

    async def chat(self, history: list, new_message: str, system_prompt: str) -> str:
        from google.genai import types
        from google.genai.errors import APIError
        import asyncio
        
        try:
            gemini_history = []
            for msg in history:
                gemini_history.append(
                    types.Content(role="user", parts=[types.Part.from_text(text=msg["user_message"])])
                )
                gemini_history.append(
                    types.Content(role="model", parts=[types.Part.from_text(text=msg["ai_reply"])])
                )
            
            chat_session = self.client.chats.create(
                model=self.model_name,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                ),
                history=gemini_history
            )
            
            response = await asyncio.to_thread(chat_session.send_message, new_message)
            
            if not response.text:
                raise ValueError("Empty response from model")
                
            return response.text
            
        except APIError as e:
            logger.error(f"Gemini API Error: {e.message}")
            if e.code == 429:
                logger.info("API quota exceeded, falling back to mock chat.")
                return self._mock_chat(new_message)
            elif e.code == 400:
                raise ValueError("Invalid request to Gemini API.")
            elif e.code == 403:
                raise ValueError("Invalid API key or unauthorized access.")
            raise ValueError(f"Gemini API Error: {e.message}")
        except Exception as e:
            logger.exception("Gemini chat error")
            raise ValueError(f"Network failure or unexpected error: {str(e)}")

    def _mock_chat(self, new_message: str) -> str:
        msg = new_message.lower()
        if "tent" in msg or "sleep" in msg or "bag" in msg:
            return "🏕️ **Tents & Shelter**\n\nFor a comfortable night's sleep, I highly recommend our weather-resistant tents and insulated sleeping bags. They are perfect for staying warm and dry! Do you need a sleeping pad as well?"
        elif "boot" in msg or "shoe" in msg or "hike" in msg or "trek" in msg:
            return "🥾 **Hiking Footwear**\n\nGood hiking boots are essential! Make sure they have solid ankle support and are fully waterproof. Are you trekking on rough terrain or paved trails?"
        elif "cook" in msg or "food" in msg or "water" in msg or "stove" in msg:
            return "🍳 **Camping Kitchen**\n\nDon't forget a portable camping stove and a reliable water filter. Staying hydrated and well-fed is key to a good trip! How many people are you cooking for?"
        else:
            return "🏕️ **CampSmart Gear**\n\nThat sounds like an amazing adventure! Since I'm currently in high demand (offline fallback mode), I'd quickly recommend checking out our latest **Backpacks** and **Safety Gear**. What is your budget for this trip?"

    async def image_search(self, image_base64: str, system_prompt: str) -> str:
        from google.genai import types
        from google.genai.errors import APIError
        import base64
        import asyncio
        
        try:
            prompt = "Identify this camping/outdoor item and respond with the JSON only."
            
            try:
                image_bytes = base64.b64decode(image_base64)
            except Exception:
                raise ValueError("Invalid image format provided (base64 decode failed).")
                
            if not image_bytes:
                raise ValueError("Empty image data provided.")
                
            image_part = types.Part.from_bytes(
                data=image_bytes,
                mime_type="image/jpeg"
            )
            
            config = types.GenerateContentConfig(
                system_instruction=system_prompt,
            )
            
            response = await asyncio.to_thread(
                self.client.models.generate_content,
                model=self.model_name,
                contents=[prompt, image_part],
                config=config
            )
            
            if not response.text:
                raise ValueError("Empty search results from model")
                
            return response.text
            
        except APIError as e:
            logger.error(f"Gemini API Error: {e.message}")
            if e.code == 429:
                raise ValueError("API quota exceeded. Please try again later.")
            elif e.code == 400:
                raise ValueError("Invalid image format or request to Gemini API.")
            elif e.code == 403:
                raise ValueError("Invalid API key or unauthorized access.")
            raise ValueError(f"Gemini API Error: {e.message}")
        except ValueError as e:
            raise e
        except Exception as e:
            logger.exception("Gemini image search error")
            raise ValueError(f"Network failure or unexpected error: {str(e)}")


class OpenAIProvider(LLMProvider):
    def __init__(self, api_key: str = None):
        from openai import AsyncOpenAI
        api_key = api_key or os.environ.get("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY is missing")
        self.client = AsyncOpenAI(api_key=api_key)
        self.model_name = "gpt-5"

    async def chat(self, history: list, new_message: str, system_prompt: str) -> str:
        messages = [{"role": "system", "content": system_prompt}]
        for msg in history:
            messages.append({"role": "user", "content": msg["user_message"]})
            messages.append({"role": "assistant", "content": msg["ai_reply"]})
            
        messages.append({"role": "user", "content": new_message})
        
        response = await self.client.chat.completions.create(
            model=self.model_name,
            messages=messages,
        )
        return response.choices[0].message.content

    async def image_search(self, image_base64: str, system_prompt: str) -> str:
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": [
                {"type": "text", "text": "Identify this camping/outdoor item and respond with the JSON only."},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
            ]}
        ]
        response = await self.client.chat.completions.create(
            model=self.model_name,
            messages=messages,
        )
        return response.choices[0].message.content


def get_llm_provider(api_key: str = None) -> LLMProvider:
    default_llm = os.environ.get("DEFAULT_LLM", "gemini").lower()
    if default_llm == "openai":
        return OpenAIProvider(api_key=api_key)
    else:
        return GeminiProvider(api_key=api_key)
