package com.serumlab.game

import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.SamplerConfig
import kotlin.random.Random

/** 기기 안에서 도는 언어 모델. 안드로이드에 기대지 않으므로 PC 에서도 그대로 시험할 수 있다. */
class LocalAi(modelPath: String, cacheDir: String, backend: Backend) : AutoCloseable {
    private val engine = Engine(
        EngineConfig(modelPath = modelPath, backend = backend, maxNumTokens = 2048, cacheDir = cacheDir),
    )

    @Volatile
    private var running: Conversation? = null

    init {
        try {
            engine.initialize()
        } catch (e: Throwable) {
            runCatching { engine.close() }
            throw e
        }
    }

    /** [turns]: (역할, 내용) 목록. 첫 줄은 system, 마지막 줄은 답해야 할 user 의 말이다. */
    @Synchronized
    fun generate(turns: List<Pair<String, String>>): String {
        val config = ConversationConfig(
            systemInstruction = Contents.of(turns.first().second),
            initialMessages = turns.drop(1).dropLast(1).map { (role, text) ->
                if (role == "user") Message.user(text) else Message.model(text)
            },
            // seed 를 바꾸지 않으면 다시 물어도 늘 같은 답이 나온다
            samplerConfig = SamplerConfig(topK = 40, topP = 0.9, temperature = 0.7, seed = Random.nextInt()),
            maxOutputToken = 80,
            // Qwen3 처럼 생각 과정을 길게 쓰는 모델은 바로 대사만 하도록 끈다
            extraContext = mapOf("enable_thinking" to false),
        )
        return engine.createConversation(config).use { conversation ->
            running = conversation
            try {
                conversation.sendMessage(turns.last().second).toString()
            } finally {
                running = null
            }
        }
    }

    fun cancel() {
        running?.cancelProcess()
    }

    override fun close() = engine.close()
}
