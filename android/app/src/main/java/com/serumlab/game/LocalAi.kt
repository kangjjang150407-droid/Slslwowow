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
    private var persona: Conversation? = null // 배역 설정을 미리 읽어 둔 대화. 대사마다 복제해 쓴다
    private var personaTurns: List<Pair<String, String>> = emptyList()

    init {
        try {
            engine.initialize()
        } catch (e: Throwable) {
            runCatching { engine.close() }
            throw e
        }
    }

    /**
     * [fixed]: 늘 같은 배역 설정 (역할, 내용). 첫 줄은 system. 한 번만 읽고 재사용한다.
     * [recent]: 그 뒤의 대화. 마지막 줄은 답해야 할 user 의 말이다.
     */
    @Synchronized
    fun generate(fixed: List<Pair<String, String>>, recent: List<Pair<String, String>>): String {
        prepare(fixed)
        return persona!!.clone().use { conversation ->
            running = conversation
            try {
                conversation.sendMessage(withHistory(recent)).toString()
            } finally {
                running = null
            }
        }
    }

    /** 배역 설정을 미리 읽어 둔다. 답할 때마다 다시 읽으면 휴대폰이 오래 바빠진다. */
    @Synchronized
    fun prepare(fixed: List<Pair<String, String>>) {
        if (persona != null && personaTurns == fixed) return
        persona?.close()
        persona = null
        persona = engine.createConversation(
            ConversationConfig(
                systemInstruction = Contents.of(fixed.first().second),
                initialMessages = fixed.drop(1).map { (role, text) ->
                    if (role == "user") Message.user(text) else Message.model(text)
                },
                samplerConfig = SamplerConfig(topK = 40, topP = 0.9, temperature = 0.7, seed = Random.nextInt()),
                prefillPrefaceOnInit = true,
                maxOutputToken = 80,
                // Qwen3 처럼 생각 과정을 길게 쓰는 모델은 바로 대사만 하도록 끈다
                extraContext = mapOf("enable_thinking" to false),
            ),
        )
        personaTurns = fixed
    }

    // 복제한 대화에는 지난 말을 따로 넣을 수 없어서, 이번 말 앞에 적어 준다
    private fun withHistory(recent: List<Pair<String, String>>): String {
        val past = recent.dropLast(1)
        if (past.isEmpty()) return recent.last().second
        val lines = past.joinToString("\n") { (role, text) -> (if (role == "user") "관리자: " else "파우스트: ") + text }
        return "[지금까지]\n$lines\n[지금]\n${recent.last().second}"
    }

    fun cancel() {
        running?.cancelProcess()
    }

    @Synchronized
    override fun close() {
        persona?.close()
        persona = null
        engine.close()
    }
}
