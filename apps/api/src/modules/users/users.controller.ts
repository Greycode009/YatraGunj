/**
 * Controllers only: read the request -> validate -> call the service -> send JSON.
 * No business rules here. Methods are arrow functions so they can be passed
 * straight to the router without `.bind(this)`.
 */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import { updateMeSchema } from './users.schemas';
import type { UsersService } from './users.service';
import { toPublicUser } from './users.types';

export class UsersController {
  constructor(private readonly users: UsersService) {}

  me = async (req: Request, res: Response): Promise<void> => {
    const user = await this.users.getById(currentUser(req).id);
    res.json(toPublicUser(user));
  };

  updateMe = async (req: Request, res: Response): Promise<void> => {
    const input = updateMeSchema.parse(req.body); // throws -> 400 VALIDATION_FAILED
    const user = await this.users.updateProfile(currentUser(req).id, input);
    res.json(toPublicUser(user));
  };
}
