import * as net from "node:net";

const CATCH_ALL_TIMEOUT = 10000;

function generateRandomLocal(): string {
  return `zz-catchall-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function checkCatchAll(
  domain: string,
  mxExchange: string,
): Promise<boolean> {
  const randomEmail = `${generateRandomLocal()}@${domain}`;

  return new Promise((resolve) => {
    let resolved = false;
    const done = (result: boolean) => {
      if (resolved) return;
      resolved = true;
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };

    const socket = net.createConnection(25, mxExchange, () => {});
    socket.setEncoding("ascii");
    socket.setTimeout(CATCH_ALL_TIMEOUT);

    socket.on("error", () => done(false));
    socket.on("close", () => done(false));
    socket.on("timeout", () => done(false));

    let step = 0;
    const commands = [
      `helo ${mxExchange}\r\n`,
      `mail from: <test@check.mailcheck>\r\n`,
      `rcpt to: <${randomEmail}>\r\n`,
    ];

    socket.on("data", (data: Buffer) => {
      const response = data.toString();
      if (step === 0 && response.includes("220")) {
        socket.write(commands[0]);
        step = 1;
      } else if (step === 1 && response.match(/^250/im)) {
        socket.write(commands[1]);
        step = 2;
      } else if (step === 2 && response.match(/^250/im)) {
        socket.write(commands[2]);
        step = 3;
      } else if (step === 3) {
        if (response.match(/^250/im)) {
          done(true);
        } else {
          done(false);
        }
      }
    });
  });
}
