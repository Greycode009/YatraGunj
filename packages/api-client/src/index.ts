/**
 * Typed API functions. Usage in an app:
 *
 *   const api = createApiClient({ baseUrl, tokens: mySecureTokenStore });
 *   await api.auth.requestOtp('9812345678');
 *   const me = await api.drivers.me();
 */
import type {
  AdminCancellationInsights,
  AdminDriverListItem,
  AdminFareRule,
  AdminRatingInsights,
  AdminRideDetail,
  AdminRideListItem,
  AdminSosAlert,
  AdminUserDetail,
  AdminUserListItem,
  AdminOnlineDriver,
  AdminOverview,
  AdminWalletActionRequest,
  CancelReason,
  OnlinePaymentMethod,
  PaymentMethod,
  PaymentStatusView,
  RiderWalletView,
  StartPaymentResponse,
  EmergencyContact,
  AdminComplaint,
  AdminReplyRequest,
  ComplaintStatus,
  ComplaintView,
  CreateComplaintRequest,
  SavedPlace,
  SavedPlaceKind,
  SavedPlacesView,
  RaiseSosRequest,
  RegisterDeviceRequest,
  SosResult,
  TripShareLinkView,
  DriverTodayStats,
  EarningsSummary,
  DriverVerificationStatus,
  FareEstimate,
  LatLng,
  Paginated,
  RatingView,
  RideBidView,
  RideHistoryItem,
  RidePlace,
  RideRequestForDriver,
  RideView,
  SubmitRatingRequest,
  UpdateFareRuleRequest,
  AuthUser,
  DocumentType,
  DocumentUploadUrlResponse,
  DriverMeView,
  DriverOnlineStatus,
  Language,
  LocationPoint,
  LoginRole,
  RequestOtpResponse,
  VehicleType,
  VerifyOtpResponse,
} from '@autoride/types';
import { HttpClient, type HttpClientOptions } from './http';
import { connectRealtime } from './realtime';

export { ApiError, HttpClient } from './http';
export type { ClientErrorCode, HttpClientOptions, StoredTokens, TokenStore } from './http';
export type { RealtimeClient, ServerEvents } from './realtime';

export function createApiClient(options: HttpClientOptions) {
  const http = new HttpClient(options);

  return {
    http,

    auth: {
      requestOtp: (phone: string) =>
        http.post<RequestOtpResponse>('/auth/otp/request', { phone }, { auth: false }),

      /** Verifies the code AND saves the tokens. */
      async verifyOtp(phone: string, code: string, role: LoginRole, deviceName?: string): Promise<VerifyOtpResponse> {
        const res = await http.post<VerifyOtpResponse>(
          '/auth/otp/verify',
          { phone, code, role, ...(deviceName ? { deviceName } : {}) },
          { auth: false },
        );
        await options.tokens.set({ accessToken: res.tokens.accessToken, refreshToken: res.tokens.refreshToken });
        return res;
      },

      /** Ends the session on the server (best effort) and forgets the tokens. */
      async logout(): Promise<void> {
        await http.post('/auth/logout').catch(() => undefined);
        await options.tokens.clear();
      },
    },

    users: {
      me: () => http.get<AuthUser>('/users/me'),
      updateMe: (data: { name?: string; language?: Language }) => http.patch<AuthUser>('/users/me', data),
      /** Push notifications: call after login with the Expo push token. */
      registerDevice: (input: RegisterDeviceRequest) => http.post<void>('/users/me/devices', input),
      /** Call on logout so this phone stops getting the person's notifications. */
      unregisterDevice: (token: string) => http.post<void>('/users/me/devices/unregister', { token }),
    },

    /** Passenger-only settings. */
    passenger: {
      emergencyContact: () => http.get<{ contact: EmergencyContact | null }>('/riders/me/emergency-contact'),
      setEmergencyContact: (contact: EmergencyContact) => http.put<{ contact: EmergencyContact | null }>('/riders/me/emergency-contact', contact),
      removeEmergencyContact: () => http.delete<{ contact: null }>('/riders/me/emergency-contact'),
      /** Home / Work shortcuts + the last 5 destinations. */
      places: () => http.get<SavedPlacesView>('/riders/me/places'),
      savePlace: (kind: SavedPlaceKind, place: { lat: number; lng: number; landmark?: string | null }) =>
        http.put<SavedPlace>(`/riders/me/places/${kind}`, place),
      removePlace: (kind: SavedPlaceKind) => http.delete<void>(`/riders/me/places/${kind}`),
    },

    /** "Report a problem" tickets (both apps). */
    support: {
      /** `as: 'driver'` when the rider app reports. */
      report: (input: CreateComplaintRequest, as: 'rider' | 'driver' = 'rider') =>
        http.post<ComplaintView>('/support/complaints', input, { query: { as } }),
      mine: () => http.get<{ items: ComplaintView[] }>('/support/complaints'),
    },

    safety: {
      /** SOS. Pressing again within 10 minutes returns the same alert. */
      sos: (input: RaiseSosRequest) => http.post<SosResult>('/safety/sos', input),
      /** Passenger: live tracking link for this ride (same link if asked again). */
      shareRide: (rideId: string) => http.post<TripShareLinkView>(`/rides/${rideId}/share`),
    },

    payments: {
      /** Passenger: Cash / eSewa / Khalti (during the ride; the rider sees it). */
      setMethod: (rideId: string, method: PaymentMethod) => http.put<void>(`/rides/${rideId}/payment-method`, { method }),
      /** Passenger: start paying online -> open `checkoutUrl` in a browser. */
      payRide: (rideId: string, method: OnlinePaymentMethod) => http.post<StartPaymentResponse>(`/rides/${rideId}/pay`, { method }),
      /** Rider: the passenger paid cash instead. */
      cashReceived: (rideId: string) => http.post<void>(`/rides/${rideId}/cash-received`),
      status: (paymentId: string) => http.get<PaymentStatusView>(`/payments/${paymentId}`),
      /** Rider: balance with AutoRide + history. */
      wallet: (cursor?: string) => http.get<RiderWalletView>('/drivers/me/wallet', { query: { cursor } }),
      /** Rider: pay what you owe online. */
      payDues: (method: OnlinePaymentMethod) => http.post<StartPaymentResponse>('/drivers/me/wallet/pay-dues', { method }),
    },

    drivers: {
      me: () => http.get<DriverMeView>('/drivers/me'),
      updateMe: (data: { name?: string; licenseNumber?: string; citizenshipNumber?: string }) =>
        http.patch<DriverMeView>('/drivers/me', data),
      upsertVehicle: (data: {
        type?: VehicleType;
        plateNumber: string;
        make?: string;
        model?: string;
        color?: string;
        seats?: number;
      }) => http.put<DriverMeView>('/drivers/me/vehicle', data),
      documentUploadUrl: (data: { type: DocumentType; contentType: string; sizeBytes: number }) =>
        http.post<DocumentUploadUrlResponse>('/drivers/me/documents/upload-url', data),
      confirmDocument: (data: { type: DocumentType; key: string }) =>
        http.post<DriverMeView>('/drivers/me/documents', data),
      submit: () => http.post<DriverMeView>('/drivers/me/submit'),
    },

    admin: {
      overview: () => http.get<AdminOverview>('/admin/overview'),
      listDrivers: (query: { status?: DriverVerificationStatus; phone?: string; limit?: number; cursor?: string }) =>
        http.get<Paginated<AdminDriverListItem>>('/admin/drivers', { query }),
      getDriver: (userId: string) => http.get<DriverMeView>(`/admin/drivers/${userId}`),
      reviewDocument: (userId: string, type: DocumentType, review: { decision: 'APPROVED' | 'REJECTED'; note?: string }) =>
        http.post<DriverMeView>(`/admin/drivers/${userId}/documents/${type}/review`, review),
      approveDriver: (userId: string) => http.post<DriverMeView>(`/admin/drivers/${userId}/approve`),
      rejectDriver: (userId: string, reason: string) => http.post<DriverMeView>(`/admin/drivers/${userId}/reject`, { reason }),
      suspendDriver: (userId: string, reason: string) => http.post<DriverMeView>(`/admin/drivers/${userId}/suspend`, { reason }),
      reinstateDriver: (userId: string) => http.post<DriverMeView>(`/admin/drivers/${userId}/reinstate`),
      liveDrivers: () => http.get<AdminOnlineDriver[]>('/admin/live/drivers'),
      // rides
      listRides: (query: { group?: 'active' | 'completed' | 'cancelled' | 'unmatched'; from?: string; to?: string; userId?: string; limit?: number; cursor?: string }) =>
        http.get<Paginated<AdminRideListItem>>('/admin/rides', { query }),
      getRide: (rideId: string) => http.get<AdminRideDetail>(`/admin/rides/${rideId}`),
      cancelRide: (rideId: string, reason: string) => http.post<AdminRideDetail>(`/admin/rides/${rideId}/cancel`, { reason }),
      // people
      listUsers: (query: { q?: string; role?: 'RIDER' | 'DRIVER' | 'ADMIN'; status?: 'ACTIVE' | 'BLOCKED'; limit?: number; cursor?: string }) =>
        http.get<Paginated<AdminUserListItem>>('/admin/users', { query }),
      getUser: (userId: string) => http.get<AdminUserDetail>(`/admin/users/${userId}`),
      blockUser: (userId: string, reason: string) => http.post<AdminUserDetail>(`/admin/users/${userId}/block`, { reason }),
      unblockUser: (userId: string) => http.post<AdminUserDetail>(`/admin/users/${userId}/unblock`),
      // fares
      fareRules: () => http.get<AdminFareRule[]>('/admin/fare-rules'),
      updateFareRule: (id: string, patch: UpdateFareRuleRequest) => http.patch<AdminFareRule>(`/admin/fare-rules/${id}`, patch),
      // insights
      cancellationInsights: (days = 7) => http.get<AdminCancellationInsights>('/admin/insights/cancellations', { query: { days } }),
      ratingInsights: () => http.get<AdminRatingInsights>('/admin/insights/ratings'),
      walletEntry: (userId: string, input: AdminWalletActionRequest) => http.post<RiderWalletView>(`/admin/users/${userId}/wallet`, input),
      // SOS desk
      sosAlerts: (status?: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED') => http.get<AdminSosAlert[]>('/admin/sos', { query: { status } }),
      acknowledgeSos: (id: string) => http.post<void>(`/admin/sos/${id}/acknowledge`),
      resolveSos: (id: string, note: string) => http.post<void>(`/admin/sos/${id}/resolve`, { note }),
      // support tickets
      complaints: (status?: ComplaintStatus) => http.get<AdminComplaint[]>('/admin/complaints', { query: { status } }),
      replyComplaint: (id: string, input: AdminReplyRequest) => http.post<AdminComplaint>(`/admin/complaints/${id}/reply`, input),
      dismissComplaint: (id: string) => http.post<AdminComplaint>(`/admin/complaints/${id}/dismiss`),
    },

    rides: {
      // rider
      estimate: (pickup: LatLng, drop: LatLng) => http.post<FareEstimate>('/rides/estimate', { pickup, drop }),
      /** `idempotencyKey`: generate once per "Find auto" tap; reuse it if you retry. */
      request: (
        input: { pickup: RidePlace; drop: RidePlace; offeredFare?: number; rideType?: 'PRIVATE' | 'SHARED'; seats?: number },
        idempotencyKey: string,
      ) =>
        http.post<RideView>('/rides', input, { headers: { 'Idempotency-Key': idempotencyKey } }),
      offers: (rideId: string) => http.get<RideBidView[]>(`/rides/${rideId}/offers`),
      acceptOffer: (rideId: string, bidId: string) => http.post<RideView>(`/rides/${rideId}/offers/accept`, { bidId }),
      // rider or driver
      active: (as: 'rider' | 'driver') => http.get<{ ride: RideView | null }>('/rides/active', { query: { as } }),
      /** All my live rides (a rider carrying shared passengers has several). */
      activeAll: (as: 'rider' | 'driver') => http.get<{ rides: RideView[] }>('/rides/active/all', { query: { as } }),
      get: (rideId: string) => http.get<RideView>(`/rides/${rideId}`),
      cancel: (rideId: string, reason: CancelReason) => http.post<RideView>(`/rides/${rideId}/cancel`, { reason }),
      /** My finished rides, newest first. Pass the previous page's `nextCursor` to load more. */
      history: (as: 'rider' | 'driver', cursor?: string, limit = 20) =>
        http.get<{ items: RideHistoryItem[]; nextCursor: string | null }>('/rides/history', { query: { as, cursor, limit } }),
      rate: (rideId: string, input: SubmitRatingRequest) => http.post<RatingView>(`/rides/${rideId}/rating`, input),
      myRating: (rideId: string) => http.get<{ rating: RatingView | null }>(`/rides/${rideId}/rating`),
      // driver
      requestsForMe: () => http.get<RideRequestForDriver[]>('/drivers/me/ride-requests'),
      placeOffer: (rideId: string, amount: number) => http.post<RideBidView>(`/rides/${rideId}/offers`, { amount }),
      decline: (rideId: string) => http.post<void>(`/rides/${rideId}/decline`),
      arrived: (rideId: string) => http.post<RideView>(`/rides/${rideId}/arrived`),
      start: (rideId: string, otp: string) => http.post<RideView>(`/rides/${rideId}/start`, { otp }),
      complete: (rideId: string) => http.post<RideView>(`/rides/${rideId}/complete`),
      todayStats: () => http.get<DriverTodayStats>('/drivers/me/stats/today'),
      earnings: (days = 7) => http.get<EarningsSummary>('/drivers/me/earnings', { query: { days } }),
    },

    /** Open the live connection (call after login). */
    connectRealtime: () => connectRealtime({ baseUrl: options.baseUrl, tokens: options.tokens, http }),

    location: {
      goOnline: (point: { lat: number; lng: number; accuracy?: number }) =>
        http.post<DriverOnlineStatus>('/drivers/me/online', point),
      goOffline: () => http.post<DriverOnlineStatus>('/drivers/me/offline'),
      status: () => http.get<DriverOnlineStatus>('/drivers/me/online-status'),
      sendPoints: (points: LocationPoint[]) => http.post<{ accepted: number }>('/drivers/me/location', { points }),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
