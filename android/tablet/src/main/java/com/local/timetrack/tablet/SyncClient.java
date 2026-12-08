package com.local.timetrack.tablet;

import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.List;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

public final class SyncClient {
    public static final class Result {
        public final boolean ok;
        public final String token;
        public final int accepted;
        public final String error;

        private Result(boolean ok, String token, int accepted, String error) {
            this.ok = ok;
            this.token = token;
            this.accepted = accepted;
            this.error = error;
        }

        static Result success(String token, int accepted) {
            return new Result(true, token, accepted, "");
        }

        static Result failure(String error) {
            return new Result(false, "", 0, error);
        }
    }

    private static final class Response {
        final int code;
        final String body;

        Response(int code, String body) {
            this.code = code;
            this.body = body;
        }
    }

    private SyncClient() {
    }

    public static Result pair(String serverUrl, String code, String deviceId, String name) {
        String base = normalize(serverUrl);
        if (base.isEmpty()) return Result.failure("请填写 PC 地址");
        try {
            JSONObject body = new JSONObject();
            body.put("code", code);
            body.put("deviceId", deviceId);
            body.put("name", name);
            body.put("platform", "android");
            Response response = post(base + "/api/pair", null, body.toString());
            if (response.code != 200) return Result.failure(errorOf(response));
            JSONObject json = new JSONObject(response.body);
            String token = json.optString("token", "");
            if (token.isEmpty()) return Result.failure("配对返回没有 token");
            return Result.success(token, 0);
        } catch (Exception error) {
            return Result.failure(messageOf(error));
        }
    }

    public static Result sync(String serverUrl, String token, String deviceId, List<Segment> segments) {
        String base = normalize(serverUrl);
        if (base.isEmpty()) return Result.failure("请填写 PC 地址");
        if (token.isEmpty()) return Result.failure("还没有配对");
        try {
            JSONArray array = new JSONArray();
            for (Segment segment : segments) {
                JSONObject item = new JSONObject();
                item.put("id", segment.id);
                item.put("start", segment.start);
                item.put("end", segment.end);
                item.put("app", segment.app);
                item.put("title", segment.title);
                item.put("url", segment.url);
                array.put(item);
            }
            JSONObject plain = new JSONObject();
            plain.put("deviceId", deviceId);
            plain.put("segments", array);

            byte[] key = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            byte[] iv = new byte[12];
            new SecureRandom().nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(plain.toString().getBytes(StandardCharsets.UTF_8));

            JSONObject body = new JSONObject();
            body.put("deviceId", deviceId);
            body.put("encrypted", true);
            body.put("iv", Base64.encodeToString(iv, Base64.NO_WRAP));
            body.put("payload", Base64.encodeToString(encrypted, Base64.NO_WRAP));

            Response response = post(base + "/api/sync/segments", token, body.toString());
            if (response.code != 200) return Result.failure(errorOf(response));
            JSONObject json = new JSONObject(response.body);
            return Result.success("", json.optInt("accepted", 0));
        } catch (Exception error) {
            return Result.failure(messageOf(error));
        }
    }

    private static Response post(String endpoint, String token, String body) throws Exception {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(endpoint).openConnection();
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(20000);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            connection.setRequestProperty("Accept", "application/json");
            if (token != null && !token.isEmpty()) {
                connection.setRequestProperty("Authorization", "Bearer " + token);
            }
            try (OutputStream output = connection.getOutputStream()) {
                output.write(body.getBytes(StandardCharsets.UTF_8));
            }
            int code = connection.getResponseCode();
            InputStream stream = code >= 200 && code < 300
                    ? connection.getInputStream()
                    : connection.getErrorStream();
            return new Response(code, readFully(stream));
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static String readFully(InputStream stream) throws Exception {
        if (stream == null) return "";
        StringBuilder builder = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) builder.append(line);
        }
        return builder.toString();
    }

    private static String errorOf(Response response) {
        try {
            JSONObject json = new JSONObject(response.body);
            String error = json.optString("error", "");
            if (!error.isEmpty()) return error;
        } catch (Exception ignored) {
            // fall through
        }
        return "HTTP " + response.code;
    }

    private static String normalize(String serverUrl) {
        String value = serverUrl == null ? "" : serverUrl.trim();
        if (value.isEmpty()) return "";
        if (!value.startsWith("http://") && !value.startsWith("https://")) value = "http://" + value;
        while (value.endsWith("/")) value = value.substring(0, value.length() - 1);
        return value;
    }

    private static String messageOf(Exception error) {
        String message = error.getMessage();
        return message == null || message.isEmpty() ? error.getClass().getSimpleName() : message;
    }
}
