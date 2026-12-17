import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/env.js';

import User from '../models/user.model.js';

const authorize = async (req, res, next) => {
    try{
        let token;

        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) return res.status(401).json({ message: 'Unauthorized' });

        // Verify token
        const decoded = jwt.verify(token, JWT_SECRET);

        const user = await User.findById(decoded.userId);

        if (!user) return res.status(401).json({ message: 'Unauthorized' });

        req.user = user;
        next();

    } catch (error) {
        res.status(401).json({
            message: 'Unauthorized',
            error: error.message
        })
    }
}

// Users can only read and change their own account
export const onlySelf = (req, res, next) => {
    if (req.user._id.toString() !== req.params.id) return res.status(403).json({ message: 'Forbidden' });
    next();
}

export default authorize;