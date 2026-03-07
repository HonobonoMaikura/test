import { Client, GatewayIntentBits, ChannelType } from 'discord.js';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';

dotenv.config();

// --- [1] 設定項目 ---
const QUEUE_CHANNEL_ID = '1477177057212366929';
const CATEGORY_ID = '1477177022517350451';
const COUNTER_FILE = './gameCounter.json';
const TEAM_SIZE = 1; // 1チームあたりの人数
const TOTAL_REQUIRED = TEAM_SIZE * 2; // 合計人数

// --- [2] 初期化・ロード処理 ---
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
    ],
});

// ファイルから連番をロード
let gameCounter = fs.existsSync(COUNTER_FILE) 
    ? JSON.parse(fs.readFileSync(COUNTER_FILE, 'utf8')).nextId 
    : 1;

// --- [3] イベントリスナー ---
client.once('ready', () => console.log(`🎉 ${client.user.tag} が起動しました！`));

client.on('voiceStateUpdate', async (oldState, newState) => {
    // 入室時のみ処理
    if (newState.channelId !== QUEUE_CHANNEL_ID || oldState.channelId === newState.channelId) return;

    const channel = newState.channel;
    if (!channel) return;

    // メンバー情報が足りなければ取得
    if (channel.members.size < TOTAL_REQUIRED) {
        // await newState.guild.members.fetch().catch(console.error);
    }

    // 規定人数に達したらマッチング
    if (channel.members.size >= TOTAL_REQUIRED) {
        console.log(`✨ マッチング開始: ${TOTAL_REQUIRED}人集まりました`);
        const [t1, t2] = await createGameChannels(newState.guild);
        await moveMembers(channel.members, t1, t2);
    }
});

// --- [4] 処理関数群 ---
async function createGameChannels(guild) {
    const gameId = String(gameCounter).padStart(3, '0');
    gameCounter = (gameCounter >= 999) ? 1 : gameCounter + 1;
    fs.writeFileSync(COUNTER_FILE, JSON.stringify({ nextId: gameCounter }));

    const t1Channel = await guild.channels.create({ name: `Game#${gameId} Team 1`, type: ChannelType.GuildVoice, parent: CATEGORY_ID });
    const t2Channel = await guild.channels.create({ name: `Game#${gameId} Team 2`, type: ChannelType.GuildVoice, parent: CATEGORY_ID });

    return [t1Channel, t2Channel];
}

async function moveMembers(members, t1, t2) {
    const shuffled = Array.from(members.values()).sort(() => 0.5 - Math.random());
    
    for (let i = 0; i < TEAM_SIZE; i++) {
        await shuffled[i]?.voice.setChannel(t1).catch(console.error);
        await shuffled[i + TEAM_SIZE]?.voice.setChannel(t2).catch(console.error);
    }
    console.log("メンバー移動完了");
}

// --- [5] サーバー起動 ---
client.login(process.env.DISCORD_TOKEN);
const app = express();
app.get('/', (req, res) => res.json({ status: 'Running' }));
app.listen(process.env.PORT || 3000);