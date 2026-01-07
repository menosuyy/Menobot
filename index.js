const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const http = require('http');
const socketIo = require('socket.io');
const qrcode = require('qrcode');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, { cors: { origin: "*" } });

// إعداد متصفح خفي داخل السحابة
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu'
        ]
    }
});

// إرسال كود الـ QR للواجهة
client.on('qr', (qr) => {
    qrcode.toDataURL(qr, (err, url) => {
        io.emit('qr_code', url);
    });
});

client.on('ready', () => {
    io.emit('status', 'متصل وجاهز للإضافة!');
    console.log('WhatsApp is ready!');
});

io.on('connection', (socket) => {
    socket.on('start_adding', async (data) => {
        const { groupLink, numbers } = data;
        try {
            // استخراج كود دعوة المجموعة
            const inviteCode = groupLink.split('chat.whatsapp.com/')[1];
            const group = await client.acceptInvite(inviteCode);
            
            console.log('بدء الإضافة للمجموعة: ' + group);

            for (let num of numbers) {
                // أهم نقطة للأمان: فاصل زمني عشوائي بين 30 لـ 60 ثانية
                const delay = Math.floor(Math.random() * (60000 - 30000) + 30000);
                await new Promise(r => setTimeout(r, delay));

                try {
                    const chat = await client.getChatById(group);
                    await chat.addParticipants([`${num.trim()}@c.us`]);
                    socket.emit('update_progress', { success: true, number: num });
                } catch (err) {
                    socket.emit('update_progress', { success: false, number: num });
                }
            }
        } catch (e) {
            socket.emit('status', 'خطأ في رابط المجموعة');
        }
    });
});

client.initialize();

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Serever is running on port ' + PORT));
