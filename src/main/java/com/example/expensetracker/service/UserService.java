package com.example.expensetracker.service;

import com.example.expensetracker.model.User;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class UserService {
    public String getStatus() {
        return "UserService running";
    }
}