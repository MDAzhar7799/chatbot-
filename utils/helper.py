def format_response(response_text, intent, sentiment):
    """
    Format the final output if needed.
    """
    return {
        "response": response_text,
        "metadata": {
            "intent": intent,
            "sentiment": sentiment
        }
    }
