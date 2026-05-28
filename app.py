from flask import Flask, render_template
from flask_socketio import SocketIO, join_room, leave_room
from flask import request
from database import db
from flask_login import (
    LoginManager,
    UserMixin,
    login_user,
    logout_user,
    login_required,
    current_user
)

from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)

from flask import (
    Flask,
    render_template,
    request,
    redirect,
    url_for
)

# Message database model
class Message(db.Model):

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    username = db.Column(
        db.String(100)
    )

    room = db.Column(
        db.String(100)
    )

    text = db.Column(
        db.Text
    )

    time = db.Column(
        db.String(20)
    )
    user_id = db.Column(
    db.Integer,
    db.ForeignKey('user.id')
    )

# User database model
class User(UserMixin, db.Model):

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    username = db.Column(
        db.String(100),
        unique=True,
        nullable=False
    )

    password = db.Column(
        db.String(200),
        nullable=False
    )


# Create Flask app
app = Flask(__name__)

# SQLite database configuration
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///pulsechat.db'

# Disable tracking modification warning
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Connect database to Flask app
db.init_app(app)

# Login manager setup
login_manager = LoginManager()

login_manager.init_app(app)

login_manager.login_view = "login"

# Secret key for sessions/security
app.config['SECRET_KEY'] = 'pulsechat-secret'

# Initialize SocketIO
socketio = SocketIO(app)

# Store connected users
# Track connected users
online_users = {}

# Format:
# {
#    socket_id: username
# }

# Home route
@app.route('/')
@login_required
def home():

    return render_template(
        'index.html',
        username=current_user.username
    )

# Home route
@app.route('/messages/<room>')
@login_required
def get_messages(room):

    messages = Message.query.filter_by(

        room=room,

        user_id=current_user.id

    ).all()

    return [
        {
            "username": msg.username,
            "room": msg.room,
            "text": msg.text,
            "time": msg.time
        }

        for msg in messages
    ]
@socketio.on('send_message')
def handle_send_message(data):

    print("Message received:", data)
    
    # Save message to database
    new_message = Message(
        username=data['username'],
        room=data['room'],
        text=data['text'],
        time=data['time'],
        user_id=current_user.id
    )

    
    db.session.add(new_message)
    db.session.commit()

    socketio.emit(
        'receive_message',
        data,
        to=data['room']
    )

@socketio.on('join_room')
def handle_join_room(room):

    join_room(room)

    print(f"User joined room: {room}")

@socketio.on('leave_room')
def handle_leave_room(room):

    leave_room(room)

    print(f"User left room: {room}")

@socketio.on('register_user')
def handle_register_user(username):

    # Save username using socket ID
    online_users[request.sid] = username

    print("Online users:", online_users)

    # Send usernames only
    socketio.emit(
        'update_users',
        list(online_users.values())
    )

@socketio.on('disconnect')
def handle_disconnect():

    # Remove disconnected user
    if request.sid in online_users:

        disconnected_user = online_users.pop(request.sid)

        print(f"{disconnected_user} disconnected")

    # Send updated users list
    socketio.emit(
        'update_users',
        list(online_users.values())
    )

@socketio.on('typing')
def handle_typing(data):

    socketio.emit(
        'show_typing',
        data,
        to=data['room'],
        include_self=False
    )

@login_manager.user_loader
def load_user(user_id):

    return User.query.get(int(user_id))    


@app.route('/signup', methods=['GET', 'POST'])
def signup():

    if request.method == 'POST':

        username = request.form.get('username')

        password = request.form.get('password')

        # Check if username exists
        existing_user = User.query.filter_by(
            username=username
        ).first()

        if existing_user:

            return "Username already exists"

        # Hash password
        hashed_password = generate_password_hash(password)

        # Create new user
        new_user = User(

            username=username,

            password=hashed_password

        )

        # Save user
        db.session.add(new_user)

        db.session.commit()

        # Auto login after signup
        login_user(new_user)

        return redirect(url_for('home'))

    return render_template('signup.html')

@app.route('/login', methods=['GET', 'POST'])
def login():

    if request.method == 'POST':

        username = request.form.get('username')

        password = request.form.get('password')

        # Find user
        user = User.query.filter_by(
            username=username
        ).first()

        # Verify password
        if user and check_password_hash(
            user.password,
            password
        ):

            login_user(user)

            return redirect(url_for('home'))

        return "Invalid username or password"

    return render_template('login.html')

@app.route('/logout')
@login_required
def logout():

    logout_user()

    return redirect(url_for('login'))

# Create database tables automatically
with app.app_context():

    db.create_all()

# Run the server
if __name__ == '__main__':
    socketio.run(app, debug=True)