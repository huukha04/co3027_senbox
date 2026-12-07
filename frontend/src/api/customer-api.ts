import axiosInstance from "@/api/axiosInstance"

export function requestCustomerApiInBackground(
  method: "get" | "post" | "put",
  endpoint: string,
  payload?: object,
) {
  void axiosInstance
    .request({ method, url: endpoint, data: payload })
    .catch((error: unknown) => {
      console.warn(
        `Customer API request to ${endpoint} did not complete.`,
        error,
      )
    })
}
