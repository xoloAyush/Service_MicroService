const {subscribeToQueue} = require('./broker');

const  sendEmail  = require('../email');

module.exports = function(){

    subscribeToQueue('AUTH-NOTIFICATION.USER_CREATED',
     async(data) => {

    console.log('Received data from queue:', data);

    const YT = "https://www.youtube.com/"
    const YT_COLOR = "#e62c2cff"; 

    const emailHTMLTemplate = `
  <div style="font-family: Arial, sans-serif; padding: 20px; background: #f6f6f6;">
    <div style="max-width: 600px; margin: auto; background: #ffffff; padding: 25px; border-radius: 8px; box-shadow: 0 2px 6px rgba(0,0,0,0.15);">

      <h1 style="color: ${YT_COLOR}; font-size: 28px; margin-bottom: 10px;">
        Welcome to Our Service, ${data.fullName.firstName + " " + (data.fullName.lastName || "")}!
      </h1>

      <p style="font-size: 16px; color: #333; line-height: 1.6;">
        Thank you for registering with us. We're excited to have you on board.
      </p>

      <p style="font-size: 16px; color: #333; line-height: 1.6;">
        If you have any questions, feel free to reach out to our support team.
      </p>

      <div style="margin-top: 25px;">
        <a href="${YT}" style="background: ${YT_COLOR}; color: #fff; padding: 12px 18px; text-decoration: none; border-radius: 5px; font-size: 16px;">
          Visit Dashboard
        </a>
      </div>

      <br/>

      <p style="font-size: 14px; color: #666; margin-top: 30px;">
        Best regards,<br/>
        <strong>The Team</strong>
      </p>

    </div>
  </div>
`;


    await sendEmail(data.email, "Welcome to Our Service", "Thank you for registering with us.", emailHTMLTemplate);
})

subscribeToQueue('PAYMENT_NOTIFICATION.PAYMENT_COMPLETED',
     async(data) => {
      const emailHTMLTemplate = `
      <h1>Payment Successful!</h1>
      <p>Dear ${data.fullName.firstName + " " + (data.fullName.lastName || "")},</p>
      <p>We are pleased to inform you that your payment has been successfully processed.</p>
      <ul>
        <li><strong>Order ID:</strong> ${data.orderId || 'N/A'}</li>
        <li><strong>Payment ID:</strong> ${data.paymentId}</li>
        <li><strong>Amount:</strong> ${data.amount ? data.amount + ' ' + data.currency : 'N/A'}</li>
      </ul>
      <p>Thank you for your business!</p>
      <p>Best regards,<br/>The Team</p>
    `;
    
    await sendEmail(data.email, "Payment Successful", "We have received your payment", emailHTMLTemplate);
})

subscribeToQueue('PAYMENT_NOTIFICATION.PAYMENT_FAILED',

  async(data) => {
    const emailHTMLTemplate = `
    <h1>Payment Failed</h1>
    <p>Dear ${data.fullName.firstName + " " + (data.fullName.lastName || "")},</p>
    <p>We regret to inform you that your recent payment attempt was unsuccessful.</p>
    <ul>
      <li><strong>Payment ID:</strong> ${data.paymentId}</li>
    </ul>
    <p>Please try again or contact our support team for assistance.</p>
    <p>Best regards,<br/>The Team</p>
  `;

  await sendEmail(data.email, "Payment Failed", "We have not received your payment", emailHTMLTemplate);
  }
)

subscribeToQueue('PAYMENT_NOTIFICATION.PAYMENT_INITIATED',

  async(data) => {
    const emailHTMLTemplate = `
    <h1>Payment Initiated</h1>
    <p>Dear ${data.username},</p>
    <p>Your payment process has been initiated successfully. Here are the details:</p>
    <ul>
      <li><strong>Order ID:</strong> ${data.orderId || 'N/A'}</li>
      <li><strong>Amount:</strong> ${data.amount ? data.amount + ' ' + data.currency : 'N/A'}</li>
    </ul>
    <p>We will notify you once the payment is completed.</p>
    <p>Best regards,<br/>The Team</p>
  `;
  await sendEmail(data.email, "Payment Initiated", "Your payment process has started", emailHTMLTemplate);
  })

  subscribeToQueue('PRODUCT_NOTIFICATION.PRODUCT_CREATED',

  async(data) => {
    const emailHTMLTemplate = `
    <h1>Product Created Successfully!</h1>
    <p>Dear ${data.username},</p>
    <p>Your product with ID: <strong>${data.productId}</strong> has been created successfully.</p>
    <p>Thank you for listing your product with us!</p>
    <p>Best regards,<br/>The Team</p>
  `;

  await sendEmail(data.email, "Product Created", "Your product has been created successfully", emailHTMLTemplate);
  })

}

