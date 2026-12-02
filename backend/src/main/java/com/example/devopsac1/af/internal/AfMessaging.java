package com.example.devopsac1.af.internal;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration
@EnableScheduling
@ConditionalOnProperty(name = {"af.enabled", "af.messaging-enabled"}, havingValue = "true")
public class AfMessaging {
    private final AfStore store;
    private final RabbitTemplate rabbit;
    private final AfTrainingService training;
    public AfMessaging(AfStore store, RabbitTemplate rabbit, AfTrainingService training) { this.store = store; this.rabbit = rabbit; this.training = training; }
    @Bean Declarables afQueues() {
        DirectExchange exchange = new DirectExchange("af.training", true, false);
        Queue requests = QueueBuilder.durable("af.training.requests").deadLetterExchange("af.training").deadLetterRoutingKey("dead").build();
        Queue retry = QueueBuilder.durable("af.training.retry").ttl(5000).deadLetterExchange("af.training").deadLetterRoutingKey("request").build();
        Queue dead = QueueBuilder.durable("af.training.dead").build();
        Queue results = QueueBuilder.durable("af.training.results").build();
        return new Declarables(exchange, requests, retry, dead, results,
            BindingBuilder.bind(requests).to(exchange).with("request"), BindingBuilder.bind(retry).to(exchange).with("retry"),
            BindingBuilder.bind(dead).to(exchange).with("dead"), BindingBuilder.bind(results).to(exchange).with("result"));
    }
    @Scheduled(fixedDelayString = "${af.outbox-delay-ms:3000}", initialDelay = 5000)
    public void publish() {
        for (var row : store.list("SELECT id, payload FROM af_outbox WHERE delivered=false ORDER BY created_at LIMIT 20")) {
            try {
                MessageProperties properties = new MessageProperties();
                properties.setContentType("application/json"); properties.setDeliveryMode(MessageDeliveryMode.PERSISTENT);
                properties.setMessageId((String) row.get("id"));
                CorrelationData correlation = new CorrelationData((String) row.get("id"));
                rabbit.send("af.training", "request", new Message(((String) row.get("payload")).getBytes(StandardCharsets.UTF_8), properties), correlation);
                if (correlation.getFuture().get(3, TimeUnit.SECONDS).ack() && correlation.getReturned() == null) {
                    store.jdbc().update("UPDATE af_outbox SET delivered=true WHERE id=?", row.get("id"));
                }
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
            catch (Exception e) { org.slf4j.LoggerFactory.getLogger(AfMessaging.class).warn("Outbox retained for retry: {}", e.getClass().getSimpleName()); return; }
        }
    }
    @RabbitListener(queues = "af.training.results")
    public void result(Message message) { training.result(store.decode(new String(message.getBody(), StandardCharsets.UTF_8))); }
}
