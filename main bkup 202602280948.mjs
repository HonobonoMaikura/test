// main.mjs - Discord Botのメインプログラム

// 必要なライブラリを読み込み
import { Client, GatewayIntentBits, ChannelType } from 'discord.js';
import dotenv from 'dotenv';
import express from 'express';

// .envファイルから環境変数を読み込み
dotenv.config();

// Discord Botクライアントを作成
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,           // サーバー情報取得
        GatewayIntentBits.GuildMessages,    // メッセージ取得
        GatewayIntentBits.MessageContent,   // メッセージ内容取得
        GatewayIntentBits.GuildMembers,     // メンバー情報取得
        GatewayIntentBits.GuildVoiceStates, // ボイスチャンネル情報取得
    ],
});

// Botが起動完了したときの処理
client.once('ready', () => {
    console.log(`🎉 ${client.user.tag} が正常に起動しました！`);
    console.log(`📊 ${client.guilds.cache.size} つのサーバーに参加中`);
});

// メッセージが送信されたときの処理
client.on('messageCreate', (message) => {
    // Bot自身のメッセージは無視
    if (message.author.bot) return;
    
    // 「ping」メッセージに反応
    if (message.content.toLowerCase() === 'ping') {
        message.reply('test running');
        console.log(`📝 ${message.author.tag} が ping コマンドを使用`);
    }
});

// エラーハンドリング
client.on('error', (error) => {
    console.error('❌ Discord クライアントエラー:', error);
});

// プロセス終了時の処理
process.on('SIGINT', () => {
    console.log('🛑 Botを終了しています...');
    client.destroy();
    process.exit(0);
});

// Discord にログイン
if (!process.env.DISCORD_TOKEN) {
    console.error('❌ DISCORD_TOKEN が .env ファイルに設定されていません！');
    process.exit(1);
}

console.log('🔄 Discord に接続中...');
client.login(process.env.DISCORD_TOKEN)
    .catch(error => {
        console.error('❌ ログインに失敗しました:', error);
        process.exit(1);
    });

// Express Webサーバーの設定（Render用）
const app = express();
const port = process.env.PORT || 3000;

// ヘルスチェック用エンドポイント
app.get('/', (req, res) => {
    res.json({
        status: 'Bot is running! 🤖',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// サーバー起動
app.listen(port, () => {
    console.log(`🌐 Web サーバーがポート ${port} で起動しました`);
});

// - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

/*
client.on('voiceStateUpdate',  (oldState, newState) => {
    if(newState && oldState){
        
        //newState関係
        console.log(`NEW:userid   : ${newState.id}`);       //ユーザID
        console.log(`NEW:channelid: ${newState.channelID}`);//チャンネルID、nullならdisconnect
        console.log(`NEW:guildid  : ${newState.guild.id}`); //ギルドID

        //oldState関係
        console.log(`OLD:userid   : ${oldState.id}`);       //ユーザID
        console.log(`OLD:channelid: ${oldState.channelID}`);//チャンネルID、nullならconnect
        console.log(`OLD:guildid  : ${oldState.guild.id}`); //ギルドID
        
        if(oldState.channelID===newState.channelID){
            //ここはミュートなどの動作を行ったときに発火する場所
            console.log(`other`);
        }
        if(oldState.channelID===null && newState.channelID != null){
            //ここはconnectしたときに発火する場所
            console.log(`${newState.id} connected to ${newState.channelID}`);
            
        }
        if(oldState.channelID !=null && newState.channelID === null){
            //ここはdisconnectしたときに発火する場所
            console.log(`${newState.id} disconnected from ${oldState.channelID}`);
        }
    }
});
*/

const QUEUE_CHANNEL_ID = '1477177057212366929';
client.on('voiceStateUpdate', async (oldState, newState) => {
    /*
    // ユーザーがチャンネルに入った（または移動した）時だけ処理する
    if (!newState.channelId) return;

    // サーバー内の全てのチャンネルを取得
    const guild = newState.guild;
    const channels = guild.channels.cache;

    // ボイスチャンネルだけを抽出してループ処理
    channels.forEach((channel) => {
        // ボイスチャンネル以外は無視
        if (channel.type !== 2) return; 

        const memberCount = channel.members.size;
        console.log(`✨ チャンネル「${channel.name}」に${channel.members.size}人集まりました！`);

        if (memberCount >= 2) {
            console.log(`✨ チャンネル「${channel.name}」に2人以上集まりました！`);
            
            // ★ここに8人集まった時の「別の命令」を書く
            // 例: 特定の処理を開始する関数を呼ぶなど
            handleReadyQueue(channel);

            // サーバー情報(guild)とカテゴリーIDが必要
            const categoryId = '1477177022517350451'; 
            const [t1, t2] = await createGameChannels(newState.guild, categoryId);
    
            // この後、t1, t2 にメンバーを移動させる処理に続きます
        }
    });
    */
    // 1. Queueチャンネルに入った時かつ、入室した時だけ反応する
    if (newState.channelId !== QUEUE_CHANNEL_ID) return;
    if (oldState.channelId === newState.channelId) return; // ミュート等の更新は無視

    const channel = newState.channel;
    
    // 2. 人数チェック
    if (channel.members.size >= 2) { // 2人になったら実行
        console.log(`✨ 2人集まりました！チャンネルを作成します。`);
        
        const categoryId = '1477177022517350451'; 
        const [t1, t2] = await createGameChannels(newState.guild, categoryId);
        
        // ★ここからメンバー移動処理へ！
        await moveMembers(channel.members, t1, t2);
    }
});

// 8人集まった時に実行したい命令の関数
function handleReadyQueue(channel) {
    // ここにチーム分けやチャンネル作成のコードを書いていく
    console.log(`${channel.name} でマッチング準備`);
}

// チームのチャンネルを作成する関数
async function createGameChannels(guild, categoryId) {
    const gameId = Math.floor(Math.random() * 9000) + 1000;
    
    // チーム1用のチャンネル作成
    const t1Channel = await guild.channels.create({
        name: `Game#${gameId} Team 1`,
        type: ChannelType.GuildVoice,
        parent: categoryId,
    });

    // チーム2用のチャンネル作成
    const t2Channel = await guild.channels.create({
        name: `Game#${gameId} Team 2`,
        type: ChannelType.GuildVoice,
        parent: categoryId,
    });

    console.log(`✅ チャンネルを作成しました: Game#${gameId}`);
    return [t1Channel, t2Channel]; // 作成したチャンネルを返す
}

async function moveMembers(members, t1, t2) {
    const memberArray = Array.from(members.values());
    // ランダムにシャッフル
    const shuffled = memberArray.sort(() => 0.5 - Math.random());
    
    // 4人ずつに分割
    const team1 = shuffled.slice(0, 1);
    const team2 = shuffled.slice(1, 2);
    
    // 移動実行
    for (const member of team1) await member.voice.setChannel(t1);
    for (const member of team2) await member.voice.setChannel(t2);
    
    console.log("メンバーの移動が完了しました！");
}