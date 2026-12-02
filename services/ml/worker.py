"""At-least-once training consumer, bounded retries, confirms, and durable result events."""
import json
import logging
import os
import time
import uuid
import pika
import engine

logging.basicConfig(level=logging.INFO)


def topology(channel):
    channel.exchange_declare(exchange="af.training", exchange_type="direct", durable=True)
    queues = {"af.training.requests": ("request", {"x-dead-letter-exchange": "af.training", "x-dead-letter-routing-key": "dead"}),
              "af.training.retry": ("retry", {"x-message-ttl": 5000, "x-dead-letter-exchange": "af.training", "x-dead-letter-routing-key": "request"}),
              "af.training.results": ("result", {}), "af.training.dead": ("dead", {})}
    for name, (key, arguments) in queues.items():
        channel.queue_declare(queue=name, durable=True, arguments=arguments)
        channel.queue_bind(queue=name, exchange="af.training", routing_key=key)


def publish(channel, key, event, headers=None):
    channel.basic_publish(exchange="af.training", routing_key=key, body=json.dumps(event), mandatory=True,
                          properties=pika.BasicProperties(delivery_mode=2, content_type="application/json", headers=headers or {}))


def result(channel, job, status, version, **values):
    event_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"af/{job}/{version}"))
    publish(channel, "result", {"eventId": event_id, "jobId": job, "status": status, "version": version, **values})


def consume(channel, method, properties, body):
    try:
        event = json.loads(body)
        job = str(uuid.UUID(event["jobId"]))
        if event.get("schemaVersion") != 1 or event.get("datasetVersion") != "synthetic-v1":
            raise ValueError("Unsupported training contract")
    except (ValueError, KeyError, TypeError):
        channel.basic_reject(method.delivery_tag, requeue=False)
        return
    attempts = int((properties.headers or {}).get("af-attempt", 0))
    result(channel, job, "RUNNING", 1)
    try:
        metrics = engine.train(job)
    except Exception:
        logging.exception("Training attempt failed for %s", job)
        # If publication fails, the channel closes and the original message is
        # requeued by Rabbit. Never acknowledge before the confirmed handoff.
        if attempts < 2:
            publish(channel, "retry", event, {"af-attempt": attempts + 1})
            channel.basic_ack(method.delivery_tag)
        else:
            result(channel, job, "FAILED", 2, error="Training failed after three attempts; inspect worker logs and DLQ.")
            channel.basic_reject(method.delivery_tag, requeue=False)
        return
    # Transport failures are not training failures. Leave the original unacked
    # and reconnect; redelivery republishes the durable, already-trained result.
    result(channel, job, "SUCCEEDED", 2, **metrics)
    channel.basic_ack(method.delivery_tag)


def main():
    while True:
        try:
            parameters = pika.URLParameters(os.environ.get("RABBITMQ_URL", "amqp://af:af-local-rabbit@rabbitmq:5672/%2F"))
            parameters.heartbeat = 300
            with pika.BlockingConnection(parameters) as connection:
                channel = connection.channel()
                topology(channel)
                channel.confirm_delivery()
                channel.basic_qos(prefetch_count=1)
                channel.basic_consume(queue="af.training.requests", on_message_callback=consume)
                channel.start_consuming()
        except Exception:
            logging.exception("Worker reconnecting")
            time.sleep(5)


if __name__ == "__main__":
    main()
