import jwt from "jsonwebtoken";
import User from "../models/User.js";

//Protect routes
export const protect = async (req,res,next)=>{
    let token;
    if(req.headers.authorization && req.headers.authorization.startsWith("Bearer"))
    {
        token = req.headers.authorization.split(" ")[1];
    }
    if(!token){
        res.status(401);
        throw new Error("Not authorized, no token");
    }
    try{
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id).select("-password");
        if(!req.user){
            res.status(401);
            throw new Error("User not found");
        }
        if(!req.user.isActive){
            res.status(401);
            throw new Error("User is not active");
        }
        next();
    }
    catch(error){
        res.status(401);
        throw new Error("Not authorized, token failed");
    }
};

export const restrictTo = (...roles) => (req, res, next) =>{
    if(!roles.includes(req.user.role)){
        res.status(403);
        throw new Error(`Access denied. Only ${roles.join(", ")} can do this.`);
    }
    next();
};
