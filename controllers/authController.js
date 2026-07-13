import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";

export const registerUser = async (req,res)=>{
    const {name,email,password,role,shopName,shopDescription} = req.body;

    const userExists = await User.findOne({ email });
    if(userExists){
        res.status(400);
        throw new Error("User already exists");
    }
    if(role === "seller" && (!shopName || shopDescription)){
        res.status(400);
        throw new Error("Sellers must provide a shop name");
    }

    const user = await User.create({
        name,
        email,
        password,
        role: role || "buyer",
        shopName: shopName || "",
        shopDescription: shopDescription || ""
    });
    if(user){
        const token = generateToken(res, user._id);
        res.status(201).json({
            success:true,
            message:"User registered successfully",
            data:{
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                shopName: user.shopName,
                shopDescription: user.shopDescription,
                token
            }
        });
    }
    else{
        res.status(400);
        throw new Error("Invalid user data");
    }
}

export const loginUser = async (req,res)=>{
    const{email,password} = req.body;
    if(!email || !password){
        res.status(400);
        throw new Error("Please provide email and password");
    }
    const user = await User.findOne({email});
    if(user && (await user.matchPassword(password))){
        const token = generateToken(res, user._id);
        res.status(200).json({
            success:true,
            data:{
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,    
                shopName: user.shopName,
                shopDescription: user.shopDescription,
                token
            }
            });
    }
    else{
        res.status(401);
        throw new Error("Invalid email or password");
    }
}

export const getMe = async (req, res) => {
  const user = await User.findById(req.user._id).select("-password");
  res.status(200).json({
    success: true,
    data: user,
  });
};

export const logoutUser = async(req,res)=>{
    res.cookie("token", "", {
        httpOnly:true,
        expires: new Date(0),
    })
    
    res.status(200).json({
        success:true,
        message:"User logged out successfully"
    });
}