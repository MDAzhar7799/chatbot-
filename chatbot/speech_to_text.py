import speech_recognition as sr

def transcribe_audio(audio_file_path):
    """
    Converts speech in an audio file to text.
    """
    recognizer = sr.Recognizer()
    try:
        with sr.AudioFile(audio_file_path) as source:
            audio_data = recognizer.record(source)
            text = recognizer.recognize_google(audio_data)
            return text
    except Exception as e:
        print(f"Error in speech-to-text: {e}")
        return ""
