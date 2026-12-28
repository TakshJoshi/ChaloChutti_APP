// The package ships without types. These are the parts the app uses.
declare module "react-native-razorpay" {
  type Options = {
    key: string;
    order_id: string;
    /** In paise. */
    amount: number;
    currency: string;
    name: string;
    description?: string;
    prefill?: { name?: string; email?: string; contact?: string; method?: string };
    theme?: { color?: string };
    /** Seconds until Checkout closes itself. */
    timeout?: number;
  };
  const RazorpayCheckout: {
    /** Rejects when the user closes Checkout or the payment fails. */
    open(options: Options): Promise<unknown>;
  };
  export default RazorpayCheckout;
}
