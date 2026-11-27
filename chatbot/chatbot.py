from .tokenizer import tokenize_text
from .inference import generate_response
from .translation import translate_text
from .sentiment import analyze_sentiment
from .intent_classifier import classify_intent
import time

class ChatbotController:
    def __init__(self):
        # Initialize models here in a real application
        pass

    def process_message(self, text, language='en'):
        """
        Main pipeline for processing an incoming user message.
        """
        # 1. Translation to English if not English and input is non-ASCII (not already English)
        if language != 'en' and not text.isascii():
            text_en = translate_text(text, source_lang=language, target_lang='en')
        else:
            text_en = text

        # 2. Intent & Sentiment Analysis
        intent = classify_intent(text_en)
        sentiment = analyze_sentiment(text_en)

        # 3. Tokenization & Inference
        tokens = tokenize_text(text_en)
        response_en = generate_response(tokens, intent)

        # 4. Translation back to user language
        if language != 'en':
            final_response = translate_text(response_en, source_lang='en', target_lang=language)
        else:
            final_response = response_en
            
        return {
            'text': final_response,
            'intent': intent,
            'sentiment': sentiment,
            'audio_url': None
        }
