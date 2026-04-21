from openai import OpenAI
import os
from pinecone import Pinecone
from dotenv import load_dotenv

load_dotenv()

class ChatbotService:
    def __init__(self):
        # Initialize NVIDIA/OpenAI client
        # Using environment variable for security, but keeping the provided key as fallback
        self.api_key = os.environ.get("NVIDIA_API_KEY", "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")
        self.client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=self.api_key
        )
        
        # Initialize Pinecone Memory
        pc_key = os.environ.get("PINECONE_API_KEY")
        if pc_key:
            try:
                self.pc = Pinecone(api_key=pc_key)
                self.index = self.pc.Index("badminton-coach-memory")
            except Exception as e:
                print(f"Warning: Could not initialize Pinecone index: {e}")
                self.pc = None
                self.index = None
        else:
            self.pc = None
            self.index = None

    async def get_response(self, user_id: int, query: str, context: dict | None = None) -> str:
        """
        Calls NVIDIA's Gemma-2-27b-it model to provide specialized badminton advice.
        """
        try:
            prompt_content = f"User Query: {query}"
            
            # Retrieve Memory from Pinecone (Vector Search)
            memory_context = ""
            if self.index:
                # Placeholder for embedding generation and search
                # query_vec = self.get_embedding(query)
                # results = self.index.query(vector=query_vec, top_k=2)
                memory_context = " [System Note: Accessing historical player performance data...] "

            if context and context.get("match_id"):
                prompt_content = f"Context: User is referring to Match ID {context['match_id']}. {memory_context} {prompt_content}"

            completion = self.client.chat.completions.create(
                model="meta/llama-3.1-70b-instruct",
                messages=[
                    {"role": "user", "content": f"Instruction: You are a specialized Badminton AI Coach. You are 'fully for game' - provide perfect and highly detailed technical analysis. Be professional and encouraging. Ask: {prompt_content}"}
                ],
                temperature=0.2,
                top_p=0.7,
                max_tokens=1024,
                stream=False
            )
            
            return completion.choices[0].message.content
        except Exception as e:
            return f"I'm sorry, I encountered an error while processing your request: {str(e)}"

    async def get_streaming_response(self, query: str, context: dict | None = None):
        """
        Streaming version of the chatbot for the React UI.
        """
        prompt_content = f"User Query: {query}"
        
        # Retrieve Memory from Pinecone (Vector Search)
        memory_context = ""
        if self.index:
            memory_context = " [System Note: Accessing historical player performance data...] "

        if context and context.get("match_id"):
            prompt_content = f"Context: User is referring to Match ID {context['match_id']}. {memory_context} {prompt_content}"

        try:
            completion = self.client.chat.completions.create(
                model="meta/llama-3.1-70b-instruct",
                messages=[
                    {"role": "user", "content": f"Instruction: You are a specialized Badminton AI Coach. You are 'fully for game' - provide perfect and highly detailed technical analysis. Be professional and encouraging. Ask: {prompt_content}"}
                ],
                temperature=0.2,
                top_p=0.7,
                max_tokens=1024,
                stream=True
            )
            
            for chunk in completion:
                if chunk.choices and chunk.choices[0].delta.content is not None:
                    yield chunk.choices[0].delta.content
        except Exception as e:
            yield f"Error from AI Engine: {str(e)}"

chatbot_service = ChatbotService()
