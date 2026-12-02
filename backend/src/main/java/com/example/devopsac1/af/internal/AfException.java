package com.example.devopsac1.af.internal;

public class AfException extends RuntimeException {
    private final int status;
    public AfException(int status, String message) { super(message); this.status = status; }
    public int status() { return status; }
}
