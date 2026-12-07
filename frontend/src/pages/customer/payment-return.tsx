import { Navigate, useSearchParams } from "react-router-dom"

export default function PaymentReturnRedirect() {
  const [params] = useSearchParams()
  const paymentId = params.get("paymentId") ?? params.get("orderId")
  // Return and cancel parameters only locate the payment; the API confirms its state.
  return paymentId
    ? <Navigate to={`/payment/${encodeURIComponent(paymentId)}`} replace />
    : <Navigate to="/track-order" replace />
}
