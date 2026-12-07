class BookingNotFoundError(ValueError):
  pass


class BranchNotFoundError(ValueError):
  pass


class BookingUnavailableError(ValueError):
  pass


class BookingCapacityError(ValueError):
  pass


class BookingStatusTransitionError(ValueError):
  pass


class CustomerProfileRequiredError(ValueError):
  pass
