import http from 'http';

const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Native Pong');
});

server.listen(2804, '0.0.0.0', () => {
    console.log('Native server running on 2804');
});
