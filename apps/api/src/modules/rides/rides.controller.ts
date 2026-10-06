/** HTTP endpoints for rides — rider side, driver side, and offers. */
import type { Request, Response } from 'express';
import { currentUser } from '../../common/middleware/auth';
import type { BiddingService } from '../bidding/bidding.service';
import type { RatingsService } from '../ratings/ratings.service';
import {
  acceptBidSchema,
  activeQuerySchema,
  cancelSchema,
  earningsQuerySchema,
  estimateSchema,
  historyQuerySchema,
  placeBidSchema,
  requestRideSchema,
  rideIdParamSchema,
  startTripSchema,
} from './rides.schemas';
import type { RidesService } from './rides.service';

export class RidesController {
  constructor(
    private readonly rides: RidesService,
    private readonly bidding: BiddingService,
    private readonly ratings: RatingsService,
  ) {}

  // ----- rider -----

  estimate = async (req: Request, res: Response): Promise<void> => {
    const { pickup, drop } = estimateSchema.parse(req.body);
    res.json(await this.rides.estimate(pickup, drop));
  };

  request = async (req: Request, res: Response): Promise<void> => {
    const input = requestRideSchema.parse(req.body);
    res.status(201).json(await this.rides.requestRide(currentUser(req).id, input, req.header('idempotency-key')));
  };

  offers = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    res.json(await this.bidding.listOffers(currentUser(req).id, rideId));
  };

  acceptOffer = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const { bidId } = acceptBidSchema.parse(req.body);
    res.json(await this.bidding.acceptOffer(currentUser(req).id, rideId, bidId));
  };

  // ----- both -----

  active = async (req: Request, res: Response): Promise<void> => {
    const { as } = activeQuerySchema.parse(req.query);
    const ride = await this.rides.getActive({ userId: currentUser(req).id, role: as === 'driver' ? 'DRIVER' : 'RIDER' });
    res.json({ ride });
  };

  activeAll = async (req: Request, res: Response): Promise<void> => {
    const { as } = activeQuerySchema.parse(req.query);
    const rides = await this.rides.getActiveAll({ userId: currentUser(req).id, role: as === 'driver' ? 'DRIVER' : 'RIDER' });
    res.json({ rides });
  };

  get = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const viewer = await this.rides.resolveViewer(rideId, currentUser(req).id);
    res.json(await this.rides.getView(rideId, viewer));
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const { reason } = cancelSchema.parse(req.body);
    const viewer = await this.rides.resolveViewer(rideId, currentUser(req).id);
    res.json(await this.rides.cancel(viewer, rideId, reason));
  };

  /** My finished rides + the stars I gave for each (two modules, combined here). */
  history = async (req: Request, res: Response): Promise<void> => {
    const { as, limit, cursor } = historyQuerySchema.parse(req.query);
    const userId = currentUser(req).id;
    const page = await this.rides.history({ userId, role: as === 'driver' ? 'DRIVER' : 'RIDER' }, limit, cursor);
    const scores = await this.ratings.myScores(userId, page.items.map((r) => r.id));
    res.json({
      items: page.items.map((r) => ({ ...r, myRating: scores.get(r.id) ?? null })),
      nextCursor: page.nextCursor,
    });
  };

  // ----- driver -----

  requestsForMe = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.bidding.openRequestsForDriver(currentUser(req).id));
  };

  placeOffer = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const { amount } = placeBidSchema.parse(req.body);
    res.status(201).json(await this.bidding.placeBid(currentUser(req).id, rideId, amount));
  };

  decline = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    await this.bidding.decline(currentUser(req).id, rideId);
    res.status(204).end();
  };

  arrived = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    res.json(await this.rides.markArrived(currentUser(req).id, rideId));
  };

  start = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const { otp } = startTripSchema.parse(req.body);
    res.json(await this.rides.startTrip(currentUser(req).id, rideId, otp));
  };

  complete = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    res.json(await this.rides.completeTrip(currentUser(req).id, rideId));
  };

  earnings = async (req: Request, res: Response): Promise<void> => {
    const { days } = earningsQuerySchema.parse(req.query);
    res.json(await this.rides.driverEarnings(currentUser(req).id, days));
  };

  todayStats = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.rides.driverTodayStats(currentUser(req).id));
  };
}
