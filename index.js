const express = require('express');       // load express module
const nedb = require("nedb-promises");    // load nedb module
const bcrypt = require('bcrypt');            // load bcrypt module
const jwt = require('jsonwebtoken');    // load jsonwebtoken module
const app = express();                    // init app
const db = nedb.create('users.jsonl');    // init db
const JWT_SECRET = 'your-secret-key'

//TODO:
// automatically decode all requests from JSON and encode all responses into JSON
app.use(express.json());
app.use(express.static('public'))

//TODO:
// create route to get all user records (GET /users)
//   use db.find to get the records, then send them
//   use .catch(error=>res.send({error})) to catch and send errors
app.get('/users', async (req, res) => {
    try {
        const docs = await db.find({})
        docs.forEach(doc => delete doc.password)
        res.json(docs)
    } catch(error) {
        res.send({error})
    }
})

//TODO:
// create route to get user record (GET /users/:username)
//   use db.findOne to get user record
//     if record is found, send it
//     otherwise, send {error:'Username not found.'}
//   use .catch(error=>res.send({error})) to catch and send other errors
app.get('/users/:username', async (req, res) => {
    try {
        const user = req.params.username
        const docs = await db.findOne({username: user})
        if(!docs) 
            return res.send({error: 'Username not found.'})
        delete docs.password
        res.json(docs)
    } catch(error) {
        res.send({error})
    }
})


//TODO:
// create route to register user (POST /users)
//   ensure all fields (username, password, email, name) are specified; if not, send {error:'Missing fields.'}
//   use findOne to check if username already exists in db
//     if username exists, send {error:'Username already exists.'}
//     otherwise,
//       use insertOne to add document to database
//       if all goes well, send returned document
//   use .catch(error=>res.send({error})) to catch and send other errors
app.post('/users', async (req, res) => {
    try {
        const data = req.body
        if(!data.username || !data.password || !data.email || !data.name)
            return res.send({error:'Missing fields.'})
        const docs = await db.findOne({username: data.username})
        if(docs)
            return res.send({error:'Username already exists.'})
        const hash = await bcrypt.hash(data.password, 10)
        data.password = hash
        const newUser = await db.insert(data)
        const token = jwt.sign({username: newUser.username}, JWT_SECRET)
        await db.update({username: newUser.username}, {$set: {authToken: token}})
        delete newUser.password
        res.json({...newUser, authToken: token})
    } catch(error) {
        res.send({error})
    }
})
    
app.post('/users/auth', async (req, res) => {
    try {
        const data = req.body
        const userName = data.username
        const password = data.password
        const docs = await db.findOne({username: data.username })
        if (!docs)
            return res.send({error: 'Username not found.'})
        if (!bcrypt.compareSync(password, docs.password))
            return res.send({error: 'Invalid password.'})
        const token = jwt.sign({username: docs.username}, JWT_SECRET)
        await db.update({username: docs.username}, {$set: {authToken: token}})
        delete docs.password
        res.json({...docs, authToken: token})
    } catch(error) {
        res.send({error})
    }
})

app.patch('/users/:username', async (req, res) => {
    try {
        const auth = req.headers.authorization
        const token = auth.split(' ')[1]
        jwt.verify(token, JWT_SECRET)
        const user = req.params.username
        const data = req.body
        const result = await db.update({username: user}, {$set: data}, {})
        if(result == 1) return res.send({ok:true})
        else res.send({error:'Something went wrong.'})
    } catch(error) {
        res.send({error})
    }
})


//TODO:
// create route to delete user doc (DELETE /users/:username)
//   use deleteOne to update document in database
//     deleteOne resolves to 0 if no records were deleted, or 1 if record was deleted
//     if 0 records were deleted, send {error:'Something went wrong.'}
//     otherwise, send {ok:true}
//   use .catch(error=>res.send({error})) to catch and send other errors

app.delete('/users/:username', async (req, res) => {
    try {
        const auth = req.headers.authorization
        const token = auth.split(' ')[1]
        const user = req.params.username
        jwt.verify(token, JWT_SECRET)
        const docs = await db.remove({username: user}, {})

        if(docs == 1 ) return res.send({ok:true})
        else res.send({error:'Something went wrong.'})
    } catch(error) {
        res.send({error})
    }
})

app.post('/users/logout', async (req, res) => {
    try {
        const auth = req.headers.authorization
        const token = auth.split(' ')[1]
        const payload = jwt.verify(token, JWT_SECRET)
        await db.update({username: payload.username}, {$set: {authToken: null}}, {})
        res.send({ok: true})
    } catch(error) {
        res.send({error})
    }
})

// default route
app.all('/{*any}', (req,res) => { res.status(404).send('Invalid URL.') });

// start server
app.listen(3000,()=>console.log("Server started on http://localhost:3000"));
