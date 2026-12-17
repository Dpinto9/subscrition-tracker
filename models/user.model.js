import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
    name: { 
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        minLength: 2,
        maxLength: 50
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/.+@.+\..+/, 'Please fill a valid email address']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minLength: 6,
        select: false
    }
}, {
    timestamps: true,
    // Never send the password hash in a response
    toJSON: { transform: (doc, ret) => { delete ret.password; return ret; } }
});

const User = mongoose.model('User', userSchema);

export default User;