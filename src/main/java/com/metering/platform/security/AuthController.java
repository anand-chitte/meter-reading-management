package com.metering.platform.security;


import com.metering.platform.security.dto.AuthRequest;
import com.metering.platform.security.dto.AuthResponse;
import com.metering.platform.security.dto.RegisterRequest;
import com.metering.platform.security.service.JwtService;
import com.metering.platform.security.service.RefreshTokenService;
import com.metering.platform.user.entity.User;
import com.metering.platform.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Date;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;

    public AuthController(UserService userService, AuthenticationManager authenticationManager, JwtService jwtService,
                          RefreshTokenService refreshTokenService) {
        this.userService = userService;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        try {
            User created = userService.register(request.getUsername(), request.getPassword(), request.getRoles());
            return ResponseEntity.ok("User created: " + created.getUsername());
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(409).body(ex.getMessage());
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody AuthRequest request) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword())
            );
        } catch (AuthenticationException ex) {
            return ResponseEntity.status(401).body("Invalid credentials");
        }

        UserDetails userDetails;
        try {
            userDetails = userService.loadUserByUsername(request.getUsername());
        } catch (UsernameNotFoundException e) {
            return ResponseEntity.status(404).body("User not found");
        }

        String token = jwtService.generateToken(userDetails);
        User repositoryUser = userService.findUserEntityByUsername(userDetails.getUsername());
        var refresh = repositoryUser != null ? refreshTokenService.createRefreshToken(repositoryUser) : null;
        String refreshToken = refresh != null ? refresh.getToken() : null;
        return ResponseEntity.ok(new AuthResponse(token, refreshToken, userDetails.getUsername()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(@RequestBody Map<String, String> body) {
        String requestRefreshToken = body.get("refreshToken");
        if (requestRefreshToken == null) {
            return ResponseEntity.badRequest().body("refreshToken required");
        }
        var opt = refreshTokenService.findByToken(requestRefreshToken);
        if (opt.isEmpty()) {
            return ResponseEntity.status(403).body("Invalid refresh token");
        }
        var refreshToken = opt.get();
        if (refreshToken.isRevoked() || refreshTokenService.isExpired(refreshToken)) {
            return ResponseEntity.status(403).body("Refresh token expired or revoked");
        }
        var user = refreshToken.getUser();
        var userDetails = userService.loadUserByUsername(user.getUsername());
        String newAccessToken = jwtService.generateToken(userDetails);
        refreshTokenService.revoke(refreshToken);
        var newRefresh = refreshTokenService.createRefreshToken(user);
        return ResponseEntity.ok(new AuthResponse(newAccessToken, newRefresh.getToken(), userDetails.getUsername()));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(@RequestHeader(value = "Authorization", required = false) String authorization,
                                    @RequestBody(required = false) Map<String, String> body) {
        String requestRefreshToken = body != null ? body.get("refreshToken") : null;
        if (requestRefreshToken == null) {
            return ResponseEntity.badRequest().body("refreshToken required");
        }
        var opt = refreshTokenService.findByToken(requestRefreshToken);
        if (opt.isEmpty()) {
            return ResponseEntity.ok("Already logged out");
        }
        var refreshToken = opt.get();
        refreshTokenService.revoke(refreshToken);

        if (authorization != null && authorization.startsWith("Bearer ")) {
            String access = authorization.substring(7);
            String jti = jwtService.extractJtiSafe(access);
            if (jti != null) {
                Instant.now();
                try {
                    Date exp = jwtService.extractClaim(access, io.jsonwebtoken.Claims::getExpiration);
                    if (exp != null) exp.toInstant();
                } catch (Exception ignored) {
                    // Keep logout idempotent even if the access token cannot be parsed.
                }
            }
        }

        return ResponseEntity.ok("Logged out");
    }
}
