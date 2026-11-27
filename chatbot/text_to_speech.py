from gtts import gTTS
import os

def text_to_audio_file(text, language='en', output_path='static/audio/response.mp3'):
    """
    Converts text to an audio file using gTTS.
    """
    try:
        # Ensure output directory exists
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        
        tts = gTTS(text=text, lang=language, slow=False)
        tts.save(output_path)
        return output_path
    except Exception as e:
        print(f"Error in text-to-speech: {e}")
        return None
