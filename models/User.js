import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = mongoose.Schema(
    {
        name:{
            type:String,
            required: [true, "Name is required"]
        },
        email:{
            type:String,
            required: [true, "Email is required"],
            unique:true,
            lowercase:true,
            trim:true
        },
        password:{
            type:String,
            required: [true, "Password is required"],
            minlength: [6, "Password must be at least 6 characters long"]
        },
        role:{
            type:String,
            enum:["buyer", "seller", "admin"],
            default:"buyer"
        },
        avatar:{
            type:String,
            default:""
        },
        isActive:{
            type:Boolean,
            default:true
        },
        //for seller
        shopName:{
            type:String,
            default:""
        },
        shopDescription:{
            type:String,
            default:""
        }
    },
    {
        timestamps:true
    }
);

// Hash password before saving
userSchema.pre("save", async function (){
    if(!this.isModified("password")){
        return;
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
})

userSchema.methods.matchPassword = async function (enteredPassword){
    return await bcrypt.compare(enteredPassword, this.password);
}

const User = mongoose.model("User", userSchema);

export default User;    