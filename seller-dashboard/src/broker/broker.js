const amqplib = require('amqplib');

let channel, connection

async function connect(){

    if( connection ) return connection;

    try{

        amqplib.connect(process.env.RABBIT_URL)

        connection = await amqplib.connect(process.env.RABBIT_URL);

    // Create channel
    channel = await connection.createChannel();

    console.log("RabbitMQ connected successfully");

    }catch(error){
        console.error("RabbitMQ connection error:", error);
    throw error;
    }
}

//  message go to queueNameName -> publish
//  message from queueName -> consume

async function publishToQueue(queueName, data) {
    if (!channel || !connection) {
        await connect();
    }
    await channel.assertQueue(queueName, { durable: true });
    channel.sendToQueue(queueName, Buffer.from(JSON.stringify(data)) );

    console.log(`Message published to queueName ${queueName}`);
}

async function subscribeToQueue(queueName, callback) {
    if (!channel || !connection) {
        await connect();
    }
    await channel.assertQueue(queueName, { durable: true });
    channel.consume(queueName, async(msg) => {
        if (msg !== null) {
            const data = JSON.parse(msg.content.toString());
            
            await callback(data);
            channel.ack(msg);
        }
    });
}

//  notification subscribed queue (auth-notification-queue)

module.exports = { connect, channel, connection,
    publishToQueue,
    subscribeToQueue
 };

// (auth-notification-queue)

// ISLIYE AUTHENTICATION SERVIVE MEIN BHI RABBITMQ SETUP KARNA PAREGA