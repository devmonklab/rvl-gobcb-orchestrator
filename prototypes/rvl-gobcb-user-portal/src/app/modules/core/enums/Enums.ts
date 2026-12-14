export enum EventTypeEnum {
  Sports = 'Sport',
  Concert = 'Concert',
  Exhibition = 'Exhibition',
}

export enum AvailableTicketTypeEnum {
  AvailableNow = 'Available',
  SoldOut = 'SoldOut',
  LimitedAvailability = 'LimitedAvailability',
  ComingSoon = 'ComingSoon',
  BookingClosed = 'BookingClosed',
}

export enum OtpType {
  Phone = 'sms',
  Email = 'email',
}

export enum ImageTypeEnum {
  Sponsor = 'Sponsor',
  Banner = 'Banner',
  Grafitti = 'Graffiti',
  Advertisement = 'Advertisement',
  Hero = 'Hero',
  Registration = 'Registration',
}

export enum TicketStatus {
  Active = 'Active',
  Requested = 'Requested',
  Generated = 'Generated',
}

export enum BookingStatus {
  Paid = 'Paid',
  Requested = 'Requested',
  Generated = 'Generated',
  Cancelled = 'Cancelled',
  Pending = 'Pending',
}

export enum SortType {
  Descending = 'Descending',
  Ascending = 'Ascending',
}

export enum IsProfileCompleted {
  True = 'true',
  False = 'false'
}

export enum EventDiscountType {
  FixedAmount = 'FixedAmount',
  Percentage = 'Percentage',
}

export enum PromoDiscountType {
  FixedAmount = 'FixedAmount',
  Percentage = 'Percentage',
}

export enum PromoAppliedToType{
  BasePrice = 'BasePrice',
  DiscountedPrice = 'DiscountedPrice',
}
