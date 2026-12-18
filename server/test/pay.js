// Test helper: pay for an order through the checkout, using the file's own `call` function.
export async function payOrder(call, orderId, token, phone = "01811000003") {
  const start = await call("POST", "/payments", { order_id: orderId, phone }, token);
  if (start.status !== 201) return start;
  return call("POST", `/payments/${start.body.payment.id}/confirm`, { otp: start.body.demo.otp, pin: start.body.demo.pin }, token);
}
