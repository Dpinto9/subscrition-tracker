import { Router } from 'express';
import { getUserById, createUser, updateUser, deleteUser } from '../controllers/user.controller.js';

import authorize, { onlySelf } from '../middleware/auth.middleware.js';

const userRouter = Router();

userRouter.get( '/:id', authorize, onlySelf, getUserById);

userRouter.post( '/', createUser);

userRouter.put( '/:id', authorize, onlySelf, updateUser);

userRouter.delete( '/:id', authorize, onlySelf, deleteUser);

export default userRouter;