import { Client, GatewayIntentBits, ChannelType } from 'discord.js';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

// 連番管理用の変数
let gameCounter = 1;

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
    ],
});

// --- 起動・基本設定 ---
client.once('ready', () => {
    console.log(`🎉 ${client.user.tag} が正常に起動しました！`);
});

client.on('messageCreate', (message) => {
    if (message.author.bot) return;
    if (message.content.toLowerCase() === 'ping') message.reply('test running');
});

// --- 設定エリア ---
const QUEUE_CHANNEL_ID = '1477177057212366929';
const CATEGORY_ID = '1477177022517350451';

const TEAM_SIZE = 1; // ★ここを自由に変えてください！（例: 3人チームなら 3）
const TOTAL_REQUIRED = TEAM_SIZE * 2; // 合計人数（例: 8）
// -----------------

// --- ボイスチャンネルの監視 ---
client.on('voiceStateUpdate', async (oldState, newState) => {
    if (newState.channelId !== QUEUE_CHANNEL_ID || oldState.channelId === newState.channelId) return;

    const channel = newState.channel;
    if (channel.members.size < TOTAL_REQUIRED) {
        await newState.guild.members.fetch().catch(console.error);
    }
    // 必要な人数に達したら実行
    if (channel.members.size >= TOTAL_REQUIRED) {
        console.log(`✨ ${TOTAL_REQUIRED}人集まりました！マッチングを開始します。`);
        
        const [t1, t2] = await createGameChannels(newState.guild);
        await moveMembers(channel.members, t1, t2);
    }
});

// --- 各種関数 ---

async function createGameChannels(guild) {
    // 001, 002... の形式でID生成
    const gameId = String(gameCounter).padStart(3, '0');
    gameCounter = (gameCounter >= 999) ? 1 : gameCounter + 1; // 999でリセット
    
    const t1Channel = await guild.channels.create({
        name: `Game#${gameId} Team 1`,
        type: ChannelType.GuildVoice,
        parent: CATEGORY_ID,
    });

    const t2Channel = await guild.channels.create({
        name: `Game#${gameId} Team 2`,
        type: ChannelType.GuildVoice,
        parent: CATEGORY_ID,
    });

    console.log(`✅ 作成完了: ${t1Channel.name}`);
    return [t1Channel, t2Channel];
}

async function moveMembers(members, t1, t2) {
    const shuffled = Array.from(members.values()).sort(() => 0.5 - Math.random());
    
    // TEAM_SIZE を使って動的に分割
    const team1 = shuffled.slice(0, TEAM_SIZE);
    const team2 = shuffled.slice(TEAM_SIZE, TEAM_SIZE * 2);
    
    for (const member of team1) await member.voice.setChannel(t1).catch(console.error);
    for (const member of team2) await member.voice.setChannel(t2).catch(console.error);
    
    console.log(`メンバーの移動が完了しました！（各チーム ${TEAM_SIZE}人）`);
}

// --- ログイン & Webサーバー ---
client.login(process.env.DISCORD_TOKEN);

const app = express();
app.get('/', (req, res) => res.json({ status: 'Bot is running!' }));
app.listen(process.env.PORT || 3000);