import os
import re
from flask import Flask, render_template, request, jsonify, session
from flask_socketio import SocketIO, emit, join_room
from chatbot.chatbot import ChatbotController
from flask_cors import CORS
from database.models import db, User, Message
from sqlalchemy import or_, and_

app = Flask(__name__)
app.config['SECRET_KEY'] = 'azhar-talk-secret-2024!'

# On Vercel the project filesystem is read-only — use /tmp for SQLite
if os.environ.get('VERCEL'):
    DB_PATH = '/tmp/chat_history.db'
else:
    _db_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'database')
    os.makedirs(_db_dir, exist_ok=True)
    DB_PATH = os.path.join(_db_dir, 'chat_history.db')

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + DB_PATH
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_SECURE'] = False  # allow http on local

db.init_app(app)
CORS(app, supports_credentials=True)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

# Create tables
with app.app_context():
    db.create_all()

chatbot_controller = ChatbotController()

@app.route('/')
def index():
    return render_template('index.html')

EMAIL_REGEX = re.compile(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json or {}
    email = (data.get('email') or '').strip().lower()
    name = (data.get('name') or '').strip()
    mode = (data.get('mode') or 'auto').strip().lower()

    if len(name) < 2:
        return jsonify({'error': 'Please enter your full name (at least 2 characters).'}), 400
    if not EMAIL_REGEX.match(email):
        return jsonify({'error': 'Please enter a valid full email ID (e.g. azhar@gmail.com).'}), 400

    user = User.query.filter_by(email=email).first()

    if mode == 'register':
        if user:
            return jsonify({'error': 'This email is already registered. Please switch to Login.'}), 409
        user = User(email=email, name=name)
        db.session.add(user)
        db.session.commit()
    elif mode == 'login':
        if not user:
            return jsonify({'error': 'No account found with this email. Please create/register an account first.'}), 404
        if user.name.strip().lower() != name.lower():
            return jsonify({'error': 'Full name does not match the registered email ID.'}), 401
    else:
        if not user:
            user = User(email=email, name=name)
            db.session.add(user)
            db.session.commit()
        elif user.name.strip().lower() != name.lower():
            return jsonify({'error': 'This email is already registered under a different name.'}), 401

    session['user_id'] = user.id
    return jsonify({'id': user.id, 'name': user.name, 'email': user.email, 'bg_color': user.bg_color})

@app.route('/api/me', methods=['GET'])
def get_me():
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'Not logged in'}), 401
    user = User.query.get(user_id)
    if not user:
        session.pop('user_id', None)
        return jsonify({'error': 'Not logged in'}), 401
    return jsonify({'id': user.id, 'name': user.name, 'email': user.email, 'bg_color': user.bg_color})

@app.route('/api/logout', methods=['POST'])
def logout():
    session.pop('user_id', None)
    return jsonify({'success': True})

@app.route('/api/users', methods=['GET'])
def get_users():
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'Not logged in'}), 401
    users = User.query.filter(User.id != user_id).all()
    return jsonify([{'id': u.id, 'name': u.name} for u in users])

@app.route('/api/messages/<int:other_user_id>', methods=['GET'])
def get_messages(other_user_id):
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'Not logged in'}), 401
        
    messages = Message.query.filter(
        or_(
            and_(Message.sender_id == user_id, Message.receiver_id == other_user_id),
            and_(Message.sender_id == other_user_id, Message.receiver_id == user_id)
        )
    ).order_by(Message.timestamp.asc()).all()
    
    # Mark messages from other user as read
    unread = [m for m in messages if m.sender_id == other_user_id and not m.is_read]
    for m in unread:
        m.is_read = True
    if unread:
        db.session.commit()
        # notify sender that they were read
        socketio.emit('read_receipt', {'reader_id': user_id}, room=str(other_user_id))
        
    return jsonify([{
        'id': m.id,
        'sender_id': m.sender_id,
        'text': m.text,
        'is_read': m.is_read,
        'timestamp': m.timestamp.strftime("%I:%M %p")
    } for m in messages])

@app.route('/api/settings', methods=['POST'])
def update_settings():
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'Not logged in'}), 401
    color = request.json.get('bg_color')
    user = User.query.get(user_id)
    user.bg_color = color
    db.session.commit()
    return jsonify({'success': True})

@app.route('/api/remove_user/<int:target_user_id>', methods=['DELETE'])
def remove_user(target_user_id):
    """Remove (delete) another user and all their messages from the database."""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'Not logged in'}), 401

    # Delete all messages between current user and the target
    Message.query.filter(
        or_(
            and_(Message.sender_id == user_id, Message.receiver_id == target_user_id),
            and_(Message.sender_id == target_user_id, Message.receiver_id == user_id)
        )
    ).delete()

    # Delete the target user record
    target = User.query.get(target_user_id)
    if target:
        db.session.delete(target)
    db.session.commit()
    return jsonify({'success': True})

@app.route('/api/clear_chat/<int:other_user_id>', methods=['POST'])
def clear_chat(other_user_id):
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': 'Not logged in'}), 401
    
    Message.query.filter(
        or_(
            and_(Message.sender_id == user_id, Message.receiver_id == other_user_id),
            and_(Message.sender_id == other_user_id, Message.receiver_id == user_id)
        )
    ).delete()
    db.session.commit()
    return jsonify({'success': True})

@app.route('/api/clear_ai', methods=['POST'])
def clear_ai():
    import chatbot.inference as inf
    inf.chat_history = []
    return jsonify({'success': True})

@app.route('/api/chat', methods=['POST'])
def ai_chat():
    data = request.json
    user_message = data.get('message', '')
    language = data.get('language', 'en')
    if not user_message:
        return jsonify({'error': 'No message provided'}), 400
    response = chatbot_controller.process_message(user_message, language)
    return jsonify({
        'response': response.get('text', ''),
        'audio_url': response.get('audio_url', None),
        'intent': response.get('intent', ''),
        'sentiment': response.get('sentiment', '')
    })

@app.route('/api/translate_batch', methods=['POST'])
def translate_batch():
    data = request.json
    texts = data.get('texts', [])
    target_lang = data.get('target_lang', 'en')
    
    if target_lang == 'en':
        return jsonify({'translated': texts})
        
    from chatbot.translation import translate_text
    translated = []
    for t in texts:
        if not t or not t.strip():
            translated.append(t)
        else:
            try:
                translated.append(translate_text(t, source_lang='auto', target_lang=target_lang))
            except Exception as e:
                print("Translation error:", e)
                translated.append(t)
    return jsonify({'translated': translated})

# --- Socket.IO Handlers ---
@socketio.on('register')
def handle_register(data):
    user_id = data.get('user_id')
    if user_id:
        join_room(str(user_id))
        print("User {} registered socket.".format(user_id))

@socketio.on('private_message')
def handle_private_message(data):
    sender_id = data.get('sender_id')
    receiver_id = data.get('receiver_id')
    text = data.get('text')
    temp_id = data.get('temp_id')  # frontend temp element id suffix

    if not sender_id or not receiver_id or not text:
        return

    with app.app_context():
        msg = Message(sender_id=sender_id, receiver_id=receiver_id, text=text)
        db.session.add(msg)
        db.session.commit()

        payload = {
            'id': msg.id,
            'temp_id': temp_id,          # echo back so frontend can find pending bubble
            'sender_id': sender_id,
            'receiver_id': receiver_id,
            'text': text,
            'timestamp': msg.timestamp.strftime("%I:%M %p"),
            'is_read': False
        }

    # Send to receiver's room
    emit('receive_message', payload, room=str(receiver_id))
    # Confirm delivery back to sender (includes temp_id for bubble update)
    emit('message_sent', payload, room=str(sender_id))

@socketio.on('mark_read')
def handle_mark_read(data):
    reader_id = data.get('reader_id')
    sender_id = data.get('sender_id')
    
    with app.app_context():
        messages = Message.query.filter_by(sender_id=sender_id, receiver_id=reader_id, is_read=False).all()
        for m in messages:
            m.is_read = True
        if messages:
            db.session.commit()
    emit('read_receipt', {'reader_id': reader_id}, room=str(sender_id))

if __name__ == '__main__':
    socketio.run(app, debug=False, host='127.0.0.1', port=5000, allow_unsafe_werkzeug=True)
